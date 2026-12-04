import { matchingEquipmentTypes } from "./asset-register";
import { commissioning } from "./commissioning";
import type { AppData, User } from "./domain";
import { hasModule } from "./module-access";
import { canReadProjectDetails } from "./project-details";
import { canReadProjectResources } from "./project-resources";
import type { RegisterCommand } from "./register-commands";
import { resolveScenarioEquipment } from "./schedule-impact";
import {
  buildTagRegister,
  canReadTagRegister,
  tagRegisterHref,
  unassignedTagOwner,
} from "./tag-register";

const normalized = (s: string) => s.trim().normalize("NFKC").toLowerCase();
const linkLabel = (label: string) =>
  label.replace(/[\\[\]()*_`<>\r\n]/g, " ").trim();
type Records = Pick<AppData, "projects" | "tasks" | "memberships" | "users">;
export type RegisterReply = { text: string; href?: string };

/** Build a reply and, for an explicit open, its destination from the same authorized records as the register. */
export function registerCommandResult(
  command: RegisterCommand,
  projectId: string,
  user: User,
  records: Records,
): RegisterReply {
  const project = records.projects.find((p) => p.id === projectId);
  const members = new Set(
    records.memberships
      .filter((m) => m.projectId === projectId)
      .map((m) => m.userId),
  );
  if (!project || !members.has(user.id))
    return { text: "This project is unavailable for this account." };
  const path = (page: string, filters: Record<string, string> = {}) =>
    page + "?" + new URLSearchParams({ projectId, ...filters });
  if (command.page === "resources") {
    if (!canReadProjectResources(user))
      return { text: "Resources is unavailable for this account." };
    const href = path("/resources");
    return { href, text: `[Open project resources](${href})` };
  }
  if (command.page === "project-details") {
    if (!canReadProjectDetails(user))
      return { text: "Project Details is unavailable for this account." };
    const href = path("/project-details");
    return { href, text: `[Open Project Details](${href})` };
  }
  if (command.page === "assets") {
    if (!hasModule(user, "commissioning"))
      return { text: "Assets is unavailable for this account." };
    let href = path("/assets");
    if (command.type) {
      const types = matchingEquipmentTypes(
        commissioning(project).assets,
        command.type,
      );
      if (!types.length)
        return {
          text: `No saved equipment type matches that name. [Open Assets](${href})`,
        };
      if (types.length > 1)
        return {
          text:
            "Choose the equipment type.\n\n" +
            types
              .map(
                (type) =>
                  `- [${linkLabel(type)}](${path("/assets", { type })})`,
              )
              .join("\n"),
        };
      href = path("/assets", { type: types[0] });
    }
    if (command.asset) {
      const assets = commissioning(project).assets;
      const hit = resolveScenarioEquipment(assets, command.asset);
      if (hit.status === "resolved") href = path("/assets", { asset: hit.id });
      else if (hit.status === "ambiguous")
        return {
          text:
            "Choose the equipment by its recorded ID.\n\n" +
            hit.ids
              .map(
                (id) =>
                  `- [${linkLabel(id)}](${path("/assets", { asset: id })})`,
              )
              .join("\n"),
        };
      else
        return {
          text: `No asset has that ID or name in this project. [Search Assets](${path("/assets", { query: command.asset })})`,
        };
    }
    return { href, text: `[Open Assets](${href})` };
  }
  if (!canReadTagRegister(user))
    return { text: "The tag register is unavailable for this account." };
  const filters = { ...command.filters };
  if (command.person) {
    if (!hasModule(user, "tasks"))
      return {
        text: "Viewing tag assignments requires access to project tasks.",
      };
    const person = normalized(command.person).replace(
      /^(?:mr|mrs|ms)\.?\s+/,
      "",
    );
    if (person === "me") filters.owner = user.id;
    else if (person === "unassigned") filters.owner = unassignedTagOwner;
    else {
      const people = records.users.filter((p) => members.has(p.id));
      const exact = people.filter(
        (p) => p.id === command.person || normalized(p.name) === person,
      );
      const matches = exact.length
        ? exact
        : people.filter((p) =>
            normalized(p.name).split(/\s+/).includes(person),
          );
      if (!matches.length)
        return {
          text: "No project member matches that name. Use their full name as it appears in the tag register.",
        };
      if (matches.length > 1)
        return {
          text:
            "Choose a project member.\n\n" +
            matches
              .map(
                (p) =>
                  `- [${linkLabel(p.name)} · ${linkLabel(p.id)}](${tagRegisterHref(projectId, { ...filters, owner: p.id })})`,
              )
              .join("\n"),
        };
      filters.owner = matches[0].id;
    }
  }
  const href = tagRegisterHref(projectId, filters);
  if (!command.count) return { href, text: `[Open matching tags](${href})` };
  const counts = buildTagRegister(
    project,
    records.tasks,
    filters,
    hasModule(user, "tasks"),
  ).counts;
  const coverage =
    filters.status === "open" && counts.missing
      ? ` ${counts.missing} without a confirmed status.`
      : "";
  return {
    text: `${counts.total} ${counts.total === 1 ? "tag matches" : "tags match"} this selection.${coverage} [Open matching tags](${href})`,
  };
}

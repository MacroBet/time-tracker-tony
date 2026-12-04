import { LEVELS } from "./commissioning";
import type { TagRegisterFilters } from "./tag-register";

export type RegisterCommand =
  | {
      page: "tags";
      count: boolean;
      filters: TagRegisterFilters;
      person?: string;
    }
  | { page: "assets"; type?: string; asset?: string }
  | { page: "resources" }
  | { page: "project-details" };
const colours = new Set(
  "red orange yellow green teal blue purple pink brown grey gray black white".split(
    " ",
  ),
);
const statuses: Record<string, string> = {
  open: "open",
  approved: "approved",
  started: "started",
  "in-progress": "in-progress",
  "not-started": "not-started",
  unconfirmed: "missing",
};
const names = /^[\p{L}\p{N}][\p{L}\p{N} .&’'()_/-]{0,149}$/u;
const actions =
  /\b(?:then|also|delete|change|edit|create|move|update|remove|approve|assign|import|export|send)\b/i;

/** Recognise a single explicit read or navigation request. The rest of the conversation keeps its usual handler. */
export function parseRegisterCommand(message: string): RegisterCommand | null {
  const source = message
    .trim()
    .replace(/[?!.]+$/, "")
    .trim();
  if (
    !source ||
    source.length > 250 ||
    /[\r\n?;:]/.test(source) ||
    actions.test(source)
  )
    return null;
  const prefix = source.match(
    /^(?:please\s+)?(how many|count|open|list|show(?: me)?|which|what)\s+(?:the\s+)?(.+)$/i,
  );
  if (!prefix) return null;
  const count = /^(count|how many)$/i.test(prefix[1]);
  let body = prefix[2].replace(/\s+are there$/i, "").trim();
  if (!count) {
    if (/^project details$/i.test(body)) return { page: "project-details" };
    if (/^(?:project )?resources$/i.test(body)) return { page: "resources" };
    if (
      /^(?:all )?assets?(?: by (?:equipment )?type| (?:details|register|list|page))?$/i.test(
        body,
      )
    )
      return { page: "assets" };
    const type =
      body.match(/^assets? (?:of type|by type|type) (.+)$/i) ??
      body.match(/^(.+?) assets$/i) ??
      body.match(/^(chillers?)$/i);
    if (type && names.test(type[1])) return { page: "assets", type: type[1] };
    const asset = body.match(/^asset (.+?)(?: details)?$/i);
    if (asset && names.test(asset[1]))
      return { page: "assets", asset: asset[1] };
  }
  body = body.replace(/^(.*?\btags?) (?:are )?unassigned$/i, "unassigned $1");
  const possessive = body.match(/^(.+?)['’]s (.+?tags?)$/i);
  if (possessive) body = `${possessive[2]} for ${possessive[1]}`;
  let person: string | undefined;
  const owned =
    body.match(/^(.*?\btags?) (?:does|has) (.+?) (?:have|got)( open)?$/i) ??
    body.match(
      /^(.*?\btags?) (?:are )?(?:assigned to|owned by|for|by) (.+)$/i,
    ) ??
    body.match(/^(.*?\btags?) has (.+)$/i);
  if (owned) {
    body = owned[1];
    person = owned[2];
    if (owned[3]) body = "open " + body;
  }
  body = body
    .replace(/^details (?:for|of) /i, "")
    .replace(/^tag details for /i, "");
  body = body.replace(/\s+(?:register|details|list|page)$/i, "");
  if (person && (!names.test(person) || /\b(?:and|or)\b/i.test(person)))
    return null;
  body = body
    .toLowerCase()
    .replace(/\bin progress\b/g, "in-progress")
    .replace(/\bnot started\b/g, "not-started")
    .replace(/^all /, "");
  const tokens = body.split(/\s+/);
  const hasTag = tokens.includes("tag") || tokens.includes("tags");
  const filters: TagRegisterFilters = {};
  for (const token of tokens) {
    if (token === "tag" || token === "tags") continue;
    if (token === "my" && !person) {
      person = "me";
      continue;
    }
    if (token === "unassigned" && !person) {
      person = "unassigned";
      continue;
    }
    if (
      LEVELS.some((level) => level === token.toUpperCase()) &&
      !filters.level
    ) {
      filters.level = token.toUpperCase();
      continue;
    }
    if (
      (colours.has(token) || /^#[0-9a-f]{6}$/.test(token)) &&
      !filters.colour
    ) {
      filters.colour = token;
      continue;
    }
    if (Object.hasOwn(statuses, token) && !filters.status) {
      filters.status = statuses[token];
      continue;
    }
    return null;
  }
  if (!hasTag && !filters.level) return null;
  return { page: "tags", count, filters, ...(person && { person }) };
}

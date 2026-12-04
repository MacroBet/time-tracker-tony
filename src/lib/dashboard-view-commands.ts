import type { DashboardViewRequest } from "./dashboard-view-context";

export type DashboardViewIntent = {
  view: DashboardViewRequest;
  description: string;
};

/** A small display grammar, separate from generated answers and saved-data review. */
export function parseDashboardViewCommand(
  message: string,
): DashboardViewIntent | null {
  const source = message
    .trim()
    .replace(/[.!]+$/, "")
    .trim();
  if (/^(?:what|which) milestones are at risk\??$/i.test(source))
    return {
      view: { kind: "milestones" },
      description: "Opened milestone alerts from the saved working programme.",
    };
  if (
    /^(?:what|which) decisions are (?:still )?(?:open|outstanding|pending)\??$/i.test(
      source,
    )
  )
    return {
      view: { kind: "governance", register: "decision" },
      description: "Opened the outstanding project decisions.",
    };
  if (!source || /[\r\n?;"“”`]/.test(source)) return null;
  const text = source.toLowerCase().replace(/\s+/g, " ");
  const show = "(?:please )?(?:show(?: me)?|open) (?:the )?";
  if (
    new RegExp(
      `^${show}(?:work packages?(?: progress| status)?|wbs progress)$`,
    ).test(text)
  )
    return {
      view: { kind: "packages" },
      description: "Opened activity completion by recorded work package.",
    };
  if (new RegExp(`^${show}(?:milestone alerts|milestones at risk)$`).test(text))
    return {
      view: { kind: "milestones" },
      description: "Opened milestone alerts from the saved working programme.",
    };
  const register = text.match(
    new RegExp(`^${show}(?:open |outstanding |pending )?(risks|decisions)$`),
  );
  if (register)
    return {
      view: {
        kind: "governance",
        register: register[1] === "risks" ? "risk" : "decision",
      },
      description: `Opened the project register for open ${register[1]}.`,
    };
  if (
    new RegExp(
      `^${show}(?:profit (?:and|&) loss|p&l|financials)(?: to date)?$`,
    ).test(text)
  )
    return {
      view: { kind: "financials" },
      description: "Opened the recorded project financials.",
    };
  if (
    new RegExp(
      `^${show}(?:site work|scheduled work|who(?: is|'s) working|work)(?: for)? today and tomorrow$`,
    ).test(text)
  )
    return {
      view: { kind: "site-work" },
      description:
        "Opened scheduled activities and their assigned companies for today and tomorrow.",
    };
  if (new RegExp(`^${show}(?:the )?(?:schedule|delay) impact$`).test(text))
    return {
      view: { kind: "impact", days: 2 },
      description: "Opened the Schedule delay scenario.",
    };
  const impact = source.match(
    /^(?:please\s+)?(?:show(?:\s+me)?\s+)?(?:the\s+)?schedule impact if (?:asset\s+)?(.{1,150}?) (?:is|arrives) (one|two|three|\d{1,3}) (?:working )?days? late(?: and how it impacts (?:the )?critical path)?$/i,
  );
  if (impact && singleName(impact[1])) {
    const spelling: Record<string, number> = { one: 1, two: 2, three: 3 };
    const days = spelling[impact[2].toLowerCase()] ?? Number(impact[2]);
    if (days >= 1 && days <= 365)
      return {
        view: { kind: "impact", asset: impact[1].trim(), days },
        description: "Opened the delay scenario for the requested asset.",
      };
  }
  const siteCompany = source.match(
    /^(?:please\s+)?(?:show(?:\s+me)?|open)\s+(?:the\s+)?(?:work (?:for|by)\s+)?(.{1,150}?)\s+(?:company\s+)?working today and tomorrow$/i,
  );
  if (siteCompany && singleName(siteCompany[1]))
    return {
      view: { kind: "site-work", company: siteCompany[1].trim() },
      description: "Opened the two-day Schedule for the requested company.",
    };

  if (new RegExp(`^${show}(?:main )?(?:dashboard|overview)$`).test(text))
    return {
      view: { kind: "overview" },
      description: "Opened the project Dashboard overview.",
    };
  if (new RegExp(`^${show}issues?(?: overview| dashboard)?$`).test(text))
    return {
      view: { kind: "issues" },
      description: "Opened the project Issues overview.",
    };
  if (
    new RegExp(`^${show}(?:(?:saved )?p6 )?crit(?:ical|ival) path$`).test(text)
  )
    return {
      view: { kind: "progress", comparison: "critical" },
      description:
        "Opened the saved P6 critical activity view. Data availability and coverage are shown on the Dashboard. This does not recalculate a critical path.",
    };
  if (
    new RegExp(
      `^${show}(?:original (?:vs\\.?|versus|and) current(?: (?:curve|curves|plan|plans))?|original curve (?:vs\\.?|versus) current)$`,
    ).test(text)
  )
    return {
      view: { kind: "progress", comparison: "current" },
      description:
        "Opened the original and current Schedule comparison view. Data availability and coverage are shown on the Dashboard.",
    };
  if (
    new RegExp(
      `^${show}(?:overall|project) (?:progress|curve|progress curve)$`,
    ).test(text)
  )
    return {
      view: { kind: "progress", comparison: "overall" },
      description:
        "Opened the overall project progress view. Data availability and coverage are shown on the Dashboard.",
    };
  const horizon = text.match(
    new RegExp(
      `^${show}(?:(?:a )?(two|tow|2|four|4|six|6)[ -]weeks? look[ -]?ahead(?: report)?|next (two|2|four|4|six|6) weeks(?: look[ -]?ahead)?|look[ -]?ahead (?:for )?(?:the )?next (two|2|four|4|six|6) weeks)$`,
    ),
  );
  if (horizon) {
    const count = horizon[1] ?? horizon[2] ?? horizon[3];
    const weeks = ["two", "tow", "2"].includes(count)
      ? 2
      : ["four", "4"].includes(count)
        ? 4
        : 6;
    return {
      view: { kind: "lookahead", weeks },
      description: `Opened the Schedule lookahead view for the next ${weeks} weeks. Data availability and coverage are shown on the Dashboard.`,
    };
  }
  if (
    /^(?:(?:please )?(?:review|check|inspect) (?:the )?(?:project )?import|(?:please )?(?:show(?: me)?|open) (?:the )?(?:import (?:review|readiness)|missing (?:report )?criteria|report readiness))$/.test(
      text,
    )
  )
    return {
      view: { kind: "readiness" },
      description:
        "Opened the import and report criteria review. Data availability and coverage are shown on the Dashboard. No values are invented or changed.",
    };

  const reportNames: [string, DashboardViewRequest & { kind: "report" }][] = [
    [
      "tags? report|tag approvals?(?: report)?",
      { kind: "report", report: "tags" },
    ],
    ["tasks? report", { kind: "report", report: "tasks" }],
    ["schedule report", { kind: "report", report: "schedule" }],
    ["handover report", { kind: "report", report: "handover" }],
    ["conformance report", { kind: "report", report: "conformance" }],
    ["equipment report", { kind: "report", report: "equipment" }],
    ["trend report", { kind: "report", report: "trend" }],
    [
      "(?:test )?step progress(?: report)?|tagging step progress(?: report)?",
      { kind: "report", report: "tagging" },
    ],
    [
      "works?[ -]to[ -]go(?: report)?",
      { kind: "report", report: "works-to-go" },
    ],
    [
      "equipment suppliers?(?: needed)?(?: report)?|vendor report|supplier report",
      { kind: "report", report: "vendors" },
    ],
  ];
  for (const [pattern, view] of reportNames)
    if (new RegExp(`^${show}(?:${pattern})$`).test(text))
      return {
        view,
        description:
          view.report === "tags"
            ? "Opened the Tag report view. Data availability and coverage are shown on the Dashboard. Tag approvals remain separate from test step progress."
            : "Opened the requested project report view. Data availability and coverage are shown on the Dashboard.",
      };

  const vendorMatch = source.match(
    /^(?:please\s+)?(?:show(?:\s+me)?|open)\s+(?:the\s+)?(?:vendor|supplier)\s+(.{1,150})\s+progress$/i,
  );
  const bySupplier = source.match(
    /^(?:please\s+)?(?:show(?:\s+me)?|open)\s+(?:the\s+)?tag progress (?:by|for)\s+(.{1,150})$/i,
  );
  const vendor = (vendorMatch ?? bySupplier)?.[1].trim();
  if (vendor && singleName(vendor))
    return {
      view: { kind: "vendor-progress", vendor },
      description: `Opened the progress view for equipment supplier ${vendor}. Data availability and coverage are shown on the Dashboard. No supplier mappings are inferred.`,
    };
  return null;
}

function singleName(value: string) {
  return (
    /^[\p{L}\p{N}][\p{L}\p{N} '&+()._/-]*$/u.test(value) &&
    !/\b(?:and|or|then|also|but|only|except|not|without|with|if|after|before|move|change|edit|delete|create|add|update|remove|assign|confirm|approve|import|export|send|email)\b/i.test(
      value,
    )
  );
}

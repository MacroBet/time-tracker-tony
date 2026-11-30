// Quote the day and month from the brief so the editor can ask for the year.
// The hint never generates a date for the schedule.
const monthNames = [
  "January February March April May June July August September October November December",
  "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre",
]
  .join(" ")
  .split(" ");
const month =
  "(?:" +
  [
    ...monthNames,
    ...monthNames.map((name) => name.slice(0, 3)),
    "Sept",
    "Sett",
  ].join("|") +
  ")";
const day = String.raw`(?:0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?`;
const namedDate = new RegExp(
  String.raw`\b(?:${day}[\s-]+${month}|${month}\.?[\s-]+${day})\b\.?(?:[\s,-]+(\d{4})\b)?`,
  "gi",
);

export function dateNeedingYear(description: string) {
  for (const match of description.matchAll(namedDate)) {
    const prefix = description.slice(0, match.index);
    if (!match[1] && !/\b\d{4}[\s,-]+$/.test(prefix))
      return match[0].replace(/\.$/, "");
  }
}

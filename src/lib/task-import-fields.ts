import type { Task } from "./domain";

/** Source exports preserve their original header spelling and whitespace. */
export function taskImportFields(task: Task): Record<string, string> {
  const fields: Record<string, string> = Object.create(null);
  for (const [heading, value] of Object.entries(
    task.importData?.fields ?? {},
  )) {
    const text = value?.trim();
    if (text) fields[heading.trim().toLowerCase()] = text;
  }
  return fields;
}

export function recordedIssueType(fields: Record<string, string>) {
  return fields["issue type"] || fields.type || "";
}

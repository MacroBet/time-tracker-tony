import type { ReactNode } from "react";
import { Check } from "lucide-react";

export type TagContentRow = {
  id: string;
  title: ReactNode;
  type: "Check" | "Document" | "Custom";
  required: boolean;
  phase?: string;
  included?: boolean;
  selection?: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  };
  action?: ReactNode;
};

export function TagContentTable({
  rows,
  label,
  includeHeading = "On tag",
}: {
  rows: TagContentRow[];
  label: string;
  includeHeading?: string;
}) {
  if (!rows.length) return null;

  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="max-h-[28rem] min-w-0 overflow-auto overscroll-contain rounded-md border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <table className="w-full table-fixed text-left text-sm">
        <caption className="sr-only">{label}</caption>
        <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Item
            </th>
            <th
              scope="col"
              className="hidden px-2 py-2 font-semibold sm:table-cell sm:w-24"
            >
              Type
            </th>
            <th
              scope="col"
              className="hidden px-2 py-2 font-semibold sm:table-cell sm:w-24"
            >
              Requirement
            </th>
            <th
              scope="col"
              className="w-16 px-1 py-2 text-center font-semibold sm:w-20"
            >
              {includeHeading}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => {
            const requirement = row.required ? "Required" : "Optional";
            return (
              <tr key={row.id} className="hover:bg-muted/50">
                <td className="break-words px-3 py-1.5 [overflow-wrap:anywhere]">
                  {row.title}
                  {row.phase && (
                    <span className="block text-xs text-muted-foreground">
                      {row.phase}
                    </span>
                  )}
                  <span className="block text-xs text-muted-foreground sm:hidden">
                    {row.type} · {requirement}
                  </span>
                </td>
                <td className="hidden px-2 py-1.5 text-xs text-muted-foreground sm:table-cell">
                  {row.type}
                </td>
                <td className="hidden px-2 py-1.5 text-xs sm:table-cell">
                  {requirement}
                </td>
                <td className="text-center">
                  {row.selection ? (
                    <label className="mx-auto flex min-h-11 w-11 cursor-pointer items-center justify-center has-[:disabled]:cursor-default sm:min-h-9">
                      <input
                        type="checkbox"
                        aria-label={row.selection.label}
                        className="size-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        checked={row.selection.checked}
                        onChange={(event) =>
                          row.selection?.onChange(event.target.checked)
                        }
                      />
                    </label>
                  ) : row.included ? (
                    <span className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-primary">
                      <Check className="size-3.5" aria-hidden="true" />
                      Added
                    </span>
                  ) : (
                    (row.action ?? (
                      <span className="text-xs text-muted-foreground">
                        Available
                      </span>
                    ))
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

import type { Company, Task } from "@/lib/domain";
import { projectIssues } from "@/lib/dashboard-issues";

const projectId = "northbank-sample";
const companies: Company[] = [
  { id: "controls", name: "Northbank Controls", logo: "" },
  { id: "electrical", name: "Beacon Electrical", logo: "" },
  { id: "mechanical", name: "Vale Mechanical", logo: "" },
];

// Fictional issues for the read-only public example. Each mark opens the rows it counts.
type SampleRow = [
  id: string,
  title: string,
  area: "A" | "B",
  company: string,
  date: string,
  status: Task["status"],
  type: string,
  cause: string,
];
const rows: SampleRow[] = [
  [
    "I-01",
    "Airflow sensor range incorrect",
    "A",
    "controls",
    "2026-07-14",
    "completed",
    "Functional test",
    "Configuration",
  ],
  [
    "I-02",
    "Pump isolation label missing",
    "A",
    "mechanical",
    "2026-08-03",
    "completed",
    "Installation",
    "Labelling",
  ],
  [
    "I-03",
    "Generator alarm contact reversed",
    "B",
    "electrical",
    "2026-08-25",
    "completed",
    "Functional test",
    "Wiring",
  ],
  [
    "I-04",
    "Valve travel feedback offset",
    "A",
    "controls",
    "2026-09-10",
    "completed",
    "Functional test",
    "Configuration",
  ],
  [
    "I-05",
    "Switchboard circuit schedule outdated",
    "B",
    "electrical",
    "2026-09-15",
    "completed",
    "Documentation",
    "Drawing revision",
  ],
  [
    "I-06",
    "Fan starter cable label unclear",
    "A",
    "electrical",
    "2026-10-02",
    "completed",
    "Installation",
    "Labelling",
  ],
  [
    "I-07",
    "Damper position not reported",
    "B",
    "controls",
    "2026-10-14",
    "in-progress",
    "Functional test",
    "Wiring",
  ],
  [
    "I-08",
    "Pressure test record incomplete",
    "A",
    "mechanical",
    "2026-10-22",
    "completed",
    "Documentation",
    "Drawing revision",
  ],
  [
    "I-09",
    "AHU interlock fails on reset",
    "A",
    "controls",
    "2026-11-06",
    "blocked",
    "Functional test",
    "Configuration",
  ],
  [
    "I-10",
    "Standby pump fails to alternate",
    "A",
    "controls",
    "2026-11-17",
    "in-progress",
    "Functional test",
    "Configuration",
  ],
  [
    "I-11",
    "Generator witness sheet missing",
    "B",
    "electrical",
    "2026-11-20",
    "pending",
    "Documentation",
    "",
  ],
  [
    "I-12",
    "Valve access panel obstructed",
    "B",
    "mechanical",
    "2026-11-26",
    "pending",
    "Installation",
    "",
  ],
];

const tasks = rows.map(
  ([id, title, area, companyId, date, status, type, cause], index): Task => {
    const timestamp = `${date}T12:00:00Z`;
    return {
      id,
      title,
      projectId,
      companyId,
      status,
      location: area,
      description: "",
      createdBy: "sample",
      discipline: "Commissioning",
      source: "excel",
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      importData: {
        file: "Northbank sample issue register",
        row: index + 2,
        status,
        assigneeType: "Company",
        assignee: companies.find((company) => company.id === companyId)!.name,
        importedAt: timestamp,
        fields: { Type: type, "Root cause": cause },
      },
    };
  },
);

export function sampleIssues(asOf: string, area: string) {
  return projectIssues(
    area ? tasks.filter((task) => task.location === area) : tasks,
    companies,
    projectId,
    asOf,
  );
}

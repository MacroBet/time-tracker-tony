import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { homeFor } from "@/lib/domain";
import { AppShell } from "@/app/components/AppShell";
import { AssignedProjects, ProjectStart } from "@/app/components/ProjectStart";
import { hasModule } from "@/lib/module-access";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/");
  const assigned = (await searchParams).view === "assigned";
  if (
    user.role !== "admin" &&
    !(assigned && user.role !== "worker" && hasModule(user, "dashboard"))
  )
    redirect(homeFor(user));
  return (
    <AppShell title="Projects" projectScoped={false}>
      {assigned ? <AssignedProjects /> : <ProjectStart />}
    </AppShell>
  );
}

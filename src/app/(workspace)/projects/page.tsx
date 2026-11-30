import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { homeFor } from "@/lib/domain";
import { AppShell } from "@/app/components/AppShell";
import { ProjectStart } from "@/app/components/ProjectStart";

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/");
  if (user.role !== "admin") redirect(homeFor(user));
  return (
    <AppShell title="Projects" projectScoped={false}>
      <ProjectStart />
    </AppShell>
  );
}

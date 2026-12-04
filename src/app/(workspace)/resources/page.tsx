import { redirect } from "next/navigation";
import { ProjectResources } from "@/app/components/ProjectResources";
import { homeFor } from "@/lib/domain";
import { canReadProjectResources } from "@/lib/project-resources";
import { currentPageUser } from "@/server/auth";

export default async function Page() {
  const user = await currentPageUser();
  if (!user) redirect("/");
  if (!canReadProjectResources(user)) redirect(homeFor(user));
  return <ProjectResources />;
}

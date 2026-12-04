import { redirect } from "next/navigation";
import { currentPageUser } from "@/server/auth";
import { homeFor } from "@/lib/domain";
import { canReadProjectDetails } from "@/lib/project-details";
import { ProjectDetailsPage } from "@/app/components/ProjectDetailsPage";

export default async function Page() {
  const user = await currentPageUser();
  if (!user) redirect("/");
  if (!canReadProjectDetails(user)) redirect(homeFor(user));
  return <ProjectDetailsPage />;
}

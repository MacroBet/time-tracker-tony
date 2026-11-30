import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { homeFor } from "@/lib/domain";
import { GuidedProjectSetup } from "@/app/components/GuidedProjectSetup";
import { getCopilotRuntimeStatus } from "@/server/copilot-config";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/");
  if (user.role !== "admin") redirect(homeFor(user));
  const { projectId } = await searchParams;
  const aiReady =
    Boolean(projectId) && (await getCopilotRuntimeStatus()).state === "ready";
  return <GuidedProjectSetup aiReady={aiReady} />;
}

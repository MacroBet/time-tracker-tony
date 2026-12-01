import { redirect } from "next/navigation";
import { currentPageUser } from "@/server/auth";
import { loadWorkspacePage } from "@/server/workspace-page";
import { dataMode } from "@/server/config";
import type { Bootstrap } from "@/lib/domain";
import { WorkspaceProvider } from "../components/WorkspaceProvider";
export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentPageUser();
  if (!user) redirect("/");
  const data: Bootstrap = {
    ...(await loadWorkspacePage(user)),
    currentUser: user,
    mode: dataMode() === "neon" ? "neon" : "demo",
  };
  return <WorkspaceProvider data={data}>{children}</WorkspaceProvider>;
}

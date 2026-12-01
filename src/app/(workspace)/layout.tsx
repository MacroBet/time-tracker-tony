import { redirect } from "next/navigation";
import { currentPageUser } from "@/server/auth";
import { loadWorkspacePage } from "@/server/workspace-page";
import { dataMode } from "@/server/config";
import { workspaceValidator } from "@/server/workspace-validator";
import type { Bootstrap } from "@/lib/domain";
import { AppProvider } from "../contexts/AppContext";
import { FeedbackButton } from "../components/FeedbackButton";
import { Toaster } from "../components/ui/sonner";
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
  return (
    <AppProvider
      key={`${data.mode}:${user.id}`}
      initialData={data}
      initialValidator={workspaceValidator(JSON.stringify(data))}
    >
      {children}
      <FeedbackButton />
      <Toaster position="top-center" richColors />
    </AppProvider>
  );
}

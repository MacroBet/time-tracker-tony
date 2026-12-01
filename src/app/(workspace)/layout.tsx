import { redirect } from "next/navigation";
import { currentPageUser } from "@/server/auth";
import { loadWorkspacePage } from "@/server/workspace-page";
import { dataMode } from "@/server/config";
import { AppProvider } from "../contexts/AppContext";
import { FeedbackButton } from "../components/FeedbackButton";
export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentPageUser();
  if (!user) redirect("/");
  const data = await loadWorkspacePage(user);
  return (
    <AppProvider
      initialData={{
        ...data,
        currentUser: user,
        mode: dataMode() === "neon" ? "neon" : "demo",
      }}
    >
      {children}
      <FeedbackButton />
    </AppProvider>
  );
}

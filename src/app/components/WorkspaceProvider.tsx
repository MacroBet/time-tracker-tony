import type { ReactNode } from "react";
import type { Bootstrap } from "@/lib/domain";
import { workspaceValidator } from "@/server/workspace-validator";
import { AppProvider } from "../contexts/AppContext";
import { FeedbackButton } from "./FeedbackButton";
import { Toaster } from "./ui/sonner";

export function WorkspaceProvider({
  data,
  children,
}: {
  data: Bootstrap;
  children: ReactNode;
}) {
  return (
    <AppProvider
      key={JSON.stringify([
        data.mode,
        data.currentUser.id,
        data.overview?.projectId,
      ])}
      initialData={data}
      initialValidator={workspaceValidator(JSON.stringify(data))}
    >
      {children}
      <FeedbackButton />
      <Toaster position="top-center" richColors />
    </AppProvider>
  );
}

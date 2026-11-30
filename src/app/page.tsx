import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { dataMode } from "@/server/config";
import { demoDirectory } from "@/server/repository";
import { homeFor } from "@/lib/domain";
import { Login } from "./components/Login";
export const dynamic = "force-dynamic";
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
  const startProject = (await searchParams).start === "project";
  const user = await currentUser();
  if (user)
    redirect(startProject && user.role === "admin" ? "/setup" : homeFor(user));
  const mode = dataMode();
  const directory =
    mode === "demo" ? await demoDirectory() : { users: [], companies: [] };
  return <Login mode={mode} {...directory} startProject={startProject} />;
}

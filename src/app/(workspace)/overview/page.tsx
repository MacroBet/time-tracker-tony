import { homeFor } from "@/lib/domain";
import { hasModule } from "@/lib/commissioning";
import { Overview } from "@/app/components/Overview";
import { currentPageUser } from "@/server/auth";
import { redirect } from "next/navigation";
export default async function Page() {
  const user = await currentPageUser();
  if (!user) redirect("/");
  if (!hasModule(user, "dashboard") && !hasModule(user, "reports"))
    redirect(homeFor(user));
  if (user.role === "worker") redirect("/dashboard");
  return <Overview />;
}

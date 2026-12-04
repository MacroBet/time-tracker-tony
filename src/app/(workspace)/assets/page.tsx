import { redirect } from "next/navigation";
import { AssetTypeWorkspace } from "@/app/components/AssetTypeWorkspace";
import { homeFor } from "@/lib/domain";
import { hasModule } from "@/lib/module-access";
import { currentUser } from "@/server/auth";

export default async function AssetsPage() {
  const user = await currentUser();
  if (!user) redirect("/");
  if (!hasModule(user, "commissioning")) redirect(homeFor(user));
  return <AssetTypeWorkspace />;
}

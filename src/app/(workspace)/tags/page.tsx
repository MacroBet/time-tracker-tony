import { redirect } from "next/navigation";
import { TagRegisterPage } from "@/app/components/TagRegisterPage";
import { homeFor } from "@/lib/domain";
import { canReadTagRegister } from "@/lib/tag-register";
import { currentPageUser } from "@/server/auth";

export default async function Page() {
  const user = await currentPageUser();
  if (!user) redirect("/");
  if (!canReadTagRegister(user)) redirect(homeFor(user));
  return <TagRegisterPage />;
}

import { redirect } from "next/navigation";
import { hasDemoSession } from "../../lib/demo-auth";
import Workspace from "../../components/Workspace";
export default async function Page() {
  if (!(await hasDemoSession())) redirect("/access");
  return <Workspace />;
}

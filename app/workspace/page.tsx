import { redirect } from "next/navigation";
import { PRIVATE_OFFICE_URL } from "../../lib/public-config";

// Retire public-test access, including previously signed-in demo browsers.
// Browser-local demo history remains untouched for a future restore/export.
export default function WorkspaceEntry() {
  redirect(PRIVATE_OFFICE_URL);
}

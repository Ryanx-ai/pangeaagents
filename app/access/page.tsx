import { redirect } from "next/navigation";
import { PRIVATE_OFFICE_URL } from "../../lib/public-config";

export default function Access() {
  redirect(PRIVATE_OFFICE_URL);
}

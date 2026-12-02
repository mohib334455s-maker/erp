import { redirect } from "next/navigation";

export default function NewExport() {
  redirect("/exports?add=1");
}

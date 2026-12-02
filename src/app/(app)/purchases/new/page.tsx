import { redirect } from "next/navigation";

export default function NewPurchase() {
  redirect("/purchases?add=1");
}

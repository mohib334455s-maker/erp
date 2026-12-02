import { redirect } from "next/navigation";

export default function NewSale() {
  redirect("/sales?add=1");
}

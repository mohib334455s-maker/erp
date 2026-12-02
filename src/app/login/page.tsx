import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { isFrontendOnly } from "@/lib/frontend-only";
import { getUser } from "@/lib/server";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (isFrontendOnly()) redirect("/");
  if (await getUser()) redirect("/");
  const [c] = await db.select({ n: count() }).from(s.users);
  return <LoginForm setup={c.n === 0} />;
}

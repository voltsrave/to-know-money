import { redirect } from "next/navigation";
import { getSession, hasOwner } from "@/server/auth";
import { LoginForm } from "../auth-forms";

export default async function LoginPage() {
  if (!(await hasOwner())) redirect("/setup");
  if (await getSession()) redirect("/");
  return <LoginForm />;
}

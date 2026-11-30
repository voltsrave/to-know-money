import { redirect } from "next/navigation";
import { currentViewer, hasMembers } from "@/server/auth";
import { LoginForm } from "../auth-forms";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (!(await hasMembers())) redirect("/setup");
  if (await currentViewer()) redirect("/");
  const { closed } = await searchParams;
  return (
    <>
      {closed && (
        <p role="alert" className="text-sm text-danger">
          บัญชีนี้ถูกปิดแล้ว ติดต่อผู้ดูแลถ้าต้องการใช้ต่อ
        </p>
      )}
      <LoginForm />
    </>
  );
}

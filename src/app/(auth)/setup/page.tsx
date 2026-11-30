import { redirect } from "next/navigation";
import { hasMembers } from "@/server/auth";
import { SignUpForm } from "../auth-forms";

export default async function SetupPage() {
  // หน้านี้ใช้ได้ครั้งเดียว: สร้างผู้ดูแลคนแรก คนต่อไปต้องมีลิงก์เชิญ (ADR 0004)
  if (await hasMembers()) redirect("/login");
  return (
    <>
      <p className="text-[15px] text-muted-foreground">
        บัญชีแรกที่สร้างจะเป็น <b className="text-foreground">ผู้ดูแล</b> หลังจากนั้นคนอื่นสมัครได้ด้วยลิงก์เชิญจากผู้ดูแลเท่านั้น
      </p>
      <SignUpForm />
    </>
  );
}

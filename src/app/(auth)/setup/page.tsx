import { redirect } from "next/navigation";
import { hasOwner } from "@/server/auth";
import { SetupForm } from "../auth-forms";

export default async function SetupPage() {
  // มีเจ้าของแล้ว = ปิดรับสมัคร (ADR 0001)
  if (await hasOwner()) redirect("/login");
  return (
    <>
      <p className="text-[15px] text-muted-foreground">
        ยังไม่มีเจ้าของ บัญชีที่สร้างตอนนี้จะเป็นบัญชีเดียวของแอป หลังจากนั้นระบบปิดรับสมัคร
      </p>
      <SetupForm />
    </>
  );
}

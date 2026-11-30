import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { currentViewer } from "@/server/auth";
import { getDb } from "@/server/db";
import { isInviteValid } from "@/server/members";
import { SignUpForm } from "../../auth-forms";

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  await connection();
  const { token } = await params;
  if (await currentViewer()) redirect("/");
  if (!(await isInviteValid(await getDb(), token))) {
    return (
      <>
        <p className="text-[15px]">ลิงก์เชิญนี้ใช้ไปแล้วหรือหมดอายุ ขอลิงก์ใหม่จากผู้ดูแล</p>
        <Link href="/login" className="text-sm underline underline-offset-4">
          มีบัญชีอยู่แล้ว? เข้าสู่ระบบ
        </Link>
      </>
    );
  }
  return (
    <>
      <p className="text-[15px] text-muted-foreground">
        คุณได้รับเชิญให้ใช้ To Know Money คุณจะได้สมุดของตัวเอง คนอื่น (รวมถึงผู้ดูแล) มองไม่เห็นรายการของคุณ
      </p>
      <SignUpForm inviteToken={token} />
    </>
  );
}

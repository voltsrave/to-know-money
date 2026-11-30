import Link from "next/link";
import { ChevronRight, Trash2 } from "lucide-react";
import { requireOwner } from "@/server/auth";
import { getDb } from "@/server/db";
import { getPeriodStartDay, listCategories } from "@/server/services";
import { signOutAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategoryManager, PasskeyManager, PeriodStartDay } from "./settings-client";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-4">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const session = await requireOwner();
  const db = await getDb();
  const [categories, startDay] = await Promise.all([listCategories(db, { includeHidden: true }), getPeriodStartDay(db)]);

  return (
    <>
      <h1 className="text-xl font-bold">ตั้งค่า</h1>

      <Section title="หมวด">
        <CategoryManager categories={categories} />
      </Section>

      <Section title="รอบสรุป">
        <PeriodStartDay value={startDay} />
      </Section>

      <Section title="ดาวน์โหลด CSV">
        <form action="/api/export" method="get" className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              ตั้งแต่ (เว้นว่าง = ทั้งหมด)
              <Input type="date" name="from" />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              ถึง
              <Input type="date" name="to" />
            </label>
          </div>
          <Button type="submit" variant="outline">
            ดาวน์โหลด
          </Button>
          <p className="text-xs text-muted-foreground">เปิดใน Excel หรือ Google Sheets ได้ ภาษาไทยไม่เพี้ยน</p>
        </form>
      </Section>

      <Section title="บัญชี">
        <p className="text-sm text-muted-foreground">
          เจ้าของ: {session.user.name} · {session.user.email}
        </p>
        <PasskeyManager />
        <Link href="/trash" className="flex h-11 items-center gap-2 rounded-xl border border-border px-3 text-[15px]">
          <Trash2 className="size-4" aria-hidden /> ถังขยะ
          <ChevronRight className="ml-auto size-4" aria-hidden />
        </Link>
        <form action={signOutAction}>
          <Button type="submit" variant="ghost" className="w-full">
            ออกจากระบบ
          </Button>
        </form>
      </Section>
    </>
  );
}

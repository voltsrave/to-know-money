import Link from "next/link";
import { ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { requireMember } from "@/server/auth";
import { getDb } from "@/server/db";
import { getSummary, listCategories, listEntries } from "@/server/services";
import { addDays, formatThaiShort, isIsoDate, todayInBangkok } from "@/core/dates";
import { formatPeriod } from "@/core/period";
import { formatBahtFixed } from "@/core/money";
import { QuickEntry } from "@/components/quick-entry";
import { EntryRow } from "@/components/entry-row";
import { DashedRule, Receipt } from "@/components/ui/card";
import { CategoryBars, TotalsTiles, changeLabel } from "@/components/summary-parts";

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { bookId } = await requireMember();
  const sp = await searchParams;
  const today = todayInBangkok();
  const d = typeof sp.d === "string" && isIsoDate(sp.d) && sp.d <= today ? sp.d : today;
  const db = await getDb();
  const [dayEntries, categories, summary] = await Promise.all([
    listEntries(db, bookId, { from: d, to: d }),
    listCategories(db, bookId, { includeHidden: true }),
    getSummary(db, bookId, { date: today }),
  ]);
  const spent = dayEntries.filter((e) => e.direction === "expense").reduce((s, e) => s + e.amount, 0);
  const received = dayEntries.filter((e) => e.direction === "income").reduce((s, e) => s + e.amount, 0);
  const receiptNo = String(dayEntries.length ? Math.min(...dayEntries.map((e) => e.id)) : 0).padStart(4, "0");
  const expenseCats = summary.byCategory.filter((c) => c.direction === "expense");

  return (
    <>
      <header className="flex items-center justify-between">
        <div className="flex flex-col">
          <span className="text-xs tracking-[0.08em] text-muted-foreground">รอบ {formatPeriod(summary.period)}</span>
          <h1 className="text-xl font-bold">To Know Money</h1>
        </div>
        <Link
          href="/settings"
          aria-label="ตั้งค่า"
          className="flex size-11 items-center justify-center rounded-[10px] border border-border bg-card"
        >
          <Settings className="size-5" aria-hidden />
        </Link>
      </header>

      <QuickEntry today={today} date={d} />

      <Receipt className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Link href={`/?d=${addDays(d, -1)}`} aria-label="วันก่อนหน้า" className="-ml-2 flex size-8 items-center justify-center rounded-lg hover:bg-muted">
              <ChevronLeft className="size-4" aria-hidden />
            </Link>
            <span>
              ใบเสร็จ{d === today ? "วันนี้" : ""} · {formatThaiShort(d)}
            </span>
            {d < today && (
              <Link href={d === addDays(today, -1) ? "/" : `/?d=${addDays(d, 1)}`} aria-label="วันถัดไป" className="flex size-8 items-center justify-center rounded-lg hover:bg-muted">
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            )}
          </div>
          <span className="num">#{receiptNo}</span>
        </div>
        <DashedRule />
        {dayEntries.length ? (
          <ul className="flex flex-col gap-1.5">
            {dayEntries.map((e) => (
              <EntryRow key={e.id} entry={e} categories={categories} />
            ))}
          </ul>
        ) : (
          <p className="py-3 text-center text-sm text-muted-foreground">ยังไม่มีรายการ ลองพิมพ์ “ข้าวมันไก่ 60” ด้านบน</p>
        )}
        <DashedRule />
        <div className="flex justify-between text-base font-semibold">
          <span>รวมจ่าย{d === today ? "วันนี้" : ""}</span>
          <span className="num">{formatBahtFixed(spent)}</span>
        </div>
        {received > 0 && (
          <div className="-mt-1 flex justify-between text-sm text-income">
            <span>รับเข้า</span>
            <span className="num">+{formatBahtFixed(received)}</span>
          </div>
        )}
      </Receipt>

      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">สรุปรอบนี้</h2>
          <Link href="/summary" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            ดูทั้งหมด
          </Link>
        </div>
        <TotalsTiles income={summary.income} expense={summary.expense} balance={summary.balance} />
        <div className="flex flex-col gap-2.5 rounded-[10px] bg-card px-3.5 py-3">
          <CategoryBars items={expenseCats} limit={3} />
          {summary.expenseChangePct !== null && (
            <p className="text-xs text-muted-foreground">
              รายจ่ายรวม {changeLabel(summary.expenseChangePct)} จากรอบก่อน
            </p>
          )}
        </div>
      </section>
    </>
  );
}

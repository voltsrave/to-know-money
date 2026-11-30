import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireMember } from "@/server/auth";
import { getDb } from "@/server/db";
import { getPeriodStartDay, getSummary } from "@/server/services";
import { isIsoDate, todayInBangkok } from "@/core/dates";
import { formatPeriod, nextPeriod } from "@/core/period";
import { formatBaht } from "@/core/money";
import { CategoryBars, TotalsTiles, changeLabel } from "@/components/summary-parts";

export default async function SummaryPage({ searchParams }: PageProps<"/summary">) {
  const { bookId } = await requireMember();
  const sp = await searchParams;
  const today = todayInBangkok();
  const d = typeof sp.d === "string" && isIsoDate(sp.d) ? sp.d : today;
  const db = await getDb();
  const [summary, startDay] = await Promise.all([getSummary(db, bookId, { date: d }), getPeriodStartDay(db, bookId)]);
  const next = nextPeriod(summary.period, startDay);
  const isCurrent = summary.period.start <= today && today <= summary.period.end;
  const expense = summary.byCategory.filter((c) => c.direction === "expense");
  const income = summary.byCategory.filter((c) => c.direction === "income");
  const q = `from=${summary.period.start}&to=${summary.period.end}`;

  return (
    <>
      <header className="flex items-center justify-between">
        <Link
          href={`/summary?d=${summary.previousPeriod.start}`}
          aria-label="รอบก่อน"
          className="flex size-11 items-center justify-center rounded-[10px] border border-border bg-card"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <div className="text-center">
          <p className="text-xs text-muted-foreground">{isCurrent ? "รอบนี้" : "รอบที่ผ่านมา"}</p>
          <h1 className="text-lg font-bold">{formatPeriod(summary.period)}</h1>
        </div>
        {isCurrent ? (
          <span className="size-11" />
        ) : (
          <Link
            href={next.start <= today && today <= next.end ? "/summary" : `/summary?d=${next.start}`}
            aria-label="รอบถัดไป"
            className="flex size-11 items-center justify-center rounded-[10px] border border-border bg-card"
          >
            <ChevronRight className="size-5" aria-hidden />
          </Link>
        )}
      </header>

      <TotalsTiles income={summary.income} expense={summary.expense} balance={summary.balance} />

      <section className="flex flex-col gap-3 rounded-[10px] bg-card px-3.5 py-3.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">รายจ่ายตามหมวด</h2>
          <span className="text-xs text-muted-foreground">เทียบรอบก่อน</span>
        </div>
        <CategoryBars items={expense} />
        <p className="border-t border-border/60 pt-2.5 text-sm text-muted-foreground">
          รอบก่อนจ่าย <span className="num text-foreground">{formatBaht(summary.previousExpense)}</span>
          {summary.expenseChangePct !== null && <> · รอบนี้ {changeLabel(summary.expenseChangePct)}</>}
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-[10px] bg-card px-3.5 py-3.5">
        <h2 className="text-[15px] font-semibold">รายรับตามหมวด</h2>
        <CategoryBars items={income} />
      </section>

      <div className="flex gap-2">
        <Link
          href={`/entries?${q}`}
          className="flex h-11 flex-1 items-center justify-center rounded-xl border border-border bg-card text-sm font-semibold"
        >
          ดูรายการในรอบนี้
        </Link>
        <a
          href={`/api/export?${q}`}
          className="flex h-11 flex-1 items-center justify-center rounded-xl border border-border bg-card text-sm font-semibold"
        >
          ดาวน์โหลด CSV
        </a>
      </div>
    </>
  );
}

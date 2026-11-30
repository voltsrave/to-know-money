import { formatBaht } from "@/core/money";
import type { CategoryTotal } from "@/server/services";

export function TotalsTiles({ income, expense, balance }: { income: number; expense: number; balance: number }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <div className="rounded-[10px] bg-card px-3 py-2.5">
        <div className="text-xs text-muted-foreground">รับ</div>
        <div className="num text-base font-semibold text-income">{formatBaht(income)}</div>
      </div>
      <div className="rounded-[10px] bg-card px-3 py-2.5">
        <div className="text-xs text-muted-foreground">จ่าย</div>
        <div className="num text-base font-semibold text-expense">{formatBaht(expense)}</div>
      </div>
      <div className="rounded-[10px] bg-primary px-3 py-2.5 text-primary-foreground">
        <div className="text-xs opacity-80">คงเหลือ</div>
        <div className="num text-base font-semibold">{formatBaht(balance)}</div>
      </div>
    </div>
  );
}

const BAR_COLORS = ["var(--bar-1)", "var(--bar-2)", "var(--bar-3)"];
const INCOME_COLOR = "var(--income)";

export function CategoryBars({ items, limit }: { items: CategoryTotal[]; limit?: number }) {
  const shown = items.filter((c) => c.total > 0).slice(0, limit ?? items.length);
  const max = Math.max(1, ...shown.map((c) => c.total));
  if (!shown.length) return <p className="text-sm text-muted-foreground">ยังไม่มีรายการในรอบนี้</p>;
  return (
    <ul className="flex flex-col gap-2.5 text-[13px]">
      {shown.map((c, i) => (
        <li key={c.categoryId} className="flex items-center gap-2.5">
          <span className="w-[92px] shrink-0 truncate">{c.name}</span>
          <div className="h-2 flex-1 rounded bg-background" aria-hidden>
            <div
              className="h-2 rounded"
              style={{ width: `${Math.max(3, (c.total / max) * 100)}%`, background: c.direction === "income" ? INCOME_COLOR : BAR_COLORS[Math.min(i, 2)] }}
            />
          </div>
          <span className="num w-[64px] shrink-0 text-right">{formatBaht(c.total)}</span>
          <span className="w-[46px] shrink-0 text-right text-xs text-muted-foreground">{changeLabel(c.changePct)}</span>
        </li>
      ))}
    </ul>
  );
}

export function changeLabel(pct: number | null) {
  if (pct === null) return "ใหม่";
  if (pct === 0) return "เท่าเดิม";
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

"use client";

import Link from "next/link";
import { useTransition } from "react";
import { changeCategoryAction } from "@/app/actions";
import { useToast } from "@/components/toast";
import { SourceBadge } from "@/components/ui/card";
import { formatBahtFixed } from "@/core/money";
import { cn } from "@/lib/utils";

export type RowEntry = {
  id: number;
  note: string | null;
  amount: number;
  direction: "income" | "expense";
  categoryId: number;
  categoryName: string;
  source: "web" | "line" | "claude";
};
export type CategoryOption = { id: number; name: string; direction: "income" | "expense"; hidden: boolean };

export function CategoryChip({ entry, categories }: { entry: RowEntry; categories: CategoryOption[] }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const options = categories.filter(
    (c) => c.direction === entry.direction && (!c.hidden || c.id === entry.categoryId),
  );
  return (
    <label className="relative shrink-0">
      <span className="sr-only">หมวดของ {entry.note ?? "รายการนี้"}</span>
      <select
        value={entry.categoryId}
        disabled={pending}
        onChange={(e) => {
          const id = Number(e.target.value);
          start(async () => {
            const res = await changeCategoryAction(entry.id, id);
            if (!res.ok) toast({ message: res.error, tone: "error" });
          });
        }}
        className="min-h-7 max-w-[120px] cursor-pointer appearance-none truncate [field-sizing:content] rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground/80 disabled:opacity-60"
      >
        {options.map((c) => (
          <option key={c.id} value={c.id} disabled={c.hidden}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function EntryRow({ entry, categories }: { entry: RowEntry; categories: CategoryOption[] }) {
  return (
    <li className="flex items-center gap-2 text-[15px]">
      <Link href={`/entries/${entry.id}`} className="min-w-0 flex-1 truncate py-1 hover:underline">
        {entry.note ?? <span className="text-muted-foreground">(ไม่มีรายละเอียด)</span>}
      </Link>
      <SourceBadge source={entry.source} />
      <CategoryChip entry={entry} categories={categories} />
      <span className={cn("num min-w-[72px] shrink-0 text-right", entry.direction === "income" && "text-income")}>
        {entry.direction === "income" ? "+" : ""}
        {formatBahtFixed(entry.amount)}
      </span>
    </li>
  );
}

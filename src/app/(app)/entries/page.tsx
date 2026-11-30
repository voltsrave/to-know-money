import Link from "next/link";
import { Search } from "lucide-react";
import { requireMember } from "@/server/auth";
import { getDb } from "@/server/db";
import { listCategories, listEntries } from "@/server/services";
import { formatThaiShort, isIsoDate } from "@/core/dates";
import { formatBahtFixed } from "@/core/money";
import { EntryRow } from "@/components/entry-row";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Direction } from "@/core/quick-entry";

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function EntriesPage({ searchParams }: PageProps<"/entries">) {
  const { bookId } = await requireMember();
  const sp = await searchParams;
  const q = str(sp.q);
  const from = isIsoDate(str(sp.from)) ? str(sp.from) : "";
  const to = isIsoDate(str(sp.to)) ? str(sp.to) : "";
  const categoryId = Number(str(sp.c)) || undefined;
  const direction = (["income", "expense"].includes(str(sp.dir)) ? str(sp.dir) : undefined) as Direction | undefined;
  const db = await getDb();
  const [rows, categories] = await Promise.all([
    listEntries(db, bookId, { q, from: from || undefined, to: to || undefined, categoryId, direction, limit: 300 }),
    listCategories(db, bookId, { includeHidden: true }),
  ]);

  const groups = new Map<string, typeof rows>();
  for (const r of rows) groups.set(r.entryDate, [...(groups.get(r.entryDate) ?? []), r]);
  const total = (dir: Direction) => rows.filter((r) => r.direction === dir).reduce((s, r) => s + r.amount, 0);
  const filtered = q || from || to || categoryId || direction;

  return (
    <>
      <h1 className="text-xl font-bold">รายการ</h1>
      <form className="flex flex-col gap-2" role="search">
        <div className="flex gap-2">
          <label htmlFor="q" className="sr-only">
            ค้นหา
          </label>
          <Input id="q" name="q" defaultValue={q} placeholder="ค้นหา เช่น กาแฟ หรือ อาหาร" />
          <Button type="submit" size="icon" aria-label="ค้นหา">
            <Search className="size-5" aria-hidden />
          </Button>
        </div>
        <details className="rounded-xl bg-card px-3 py-2" open={!!(from || to || categoryId || direction)}>
          <summary className="cursor-pointer py-1 text-sm text-muted-foreground">ตัวกรอง</summary>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              ตั้งแต่
              <Input type="date" name="from" defaultValue={from} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              ถึง
              <Input type="date" name="to" defaultValue={to} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              ทิศทาง
              <Select name="dir" defaultValue={direction ?? ""}>
                <option value="">ทั้งหมด</option>
                <option value="expense">รายจ่าย</option>
                <option value="income">รายรับ</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              หมวด
              <Select name="c" defaultValue={categoryId ?? ""}>
                <option value="">ทุกหมวด</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.direction === "income" ? " (รับ)" : ""}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </details>
      </form>

      {filtered && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {rows.length} รายการ · จ่าย <span className="num text-foreground">{formatBahtFixed(total("expense"))}</span>
            {total("income") > 0 && (
              <>
                {" "}· รับ <span className="num text-income">{formatBahtFixed(total("income"))}</span>
              </>
            )}
          </span>
          <Link href="/entries" className="underline underline-offset-4">
            ล้าง
          </Link>
        </div>
      )}

      {rows.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">ไม่พบรายการ</p>}

      {[...groups].map(([date, list]) => (
        <section key={date} className="flex flex-col gap-1.5 rounded-xl bg-card px-3.5 py-3">
          <h2 className="text-xs text-muted-foreground">{formatThaiShort(date)}</h2>
          <ul className="flex flex-col gap-1">
            {list.map((e) => (
              <EntryRow key={e.id} entry={e} categories={categories} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

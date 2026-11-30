/**
 * Service layer — การจด แก้ ลบ สรุป ของแอปทั้งหมดอยู่ที่นี่
 * หน้าเว็บ (และในอนาคต บอท LINE กับ MCP) เรียกผ่านไฟล์นี้เท่านั้น ดู ADR 0002
 */
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, like, lt, lte, or, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import * as schema from "./schema";
import { categories, categoryHints, entries, settings, type Category, type Entry } from "./schema";

/** ทุกฟังก์ชันรับ bookId และกรองด้วยสมุดเสมอ — ห้ามอ่านข้ามสมุด (ADR 0004) */
export type BookId = number;
import { DEFAULT_CATEGORIES } from "@/core/defaults";
import { addDays, isIsoDate, todayInBangkok, type IsoDate } from "@/core/dates";
import { clampStartDay, periodContaining, previousPeriod, type Period } from "@/core/period";
import { hintKey, parseQuickEntry, type Direction } from "@/core/quick-entry";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = BaseSQLiteDatabase<"sync" | "async", any, typeof schema>;
export type Source = Entry["source"];

export class UserError extends Error {}

const TRASH_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/* ───────────── หมวด ───────────── */

/** สร้างหมวดตั้งต้นและคำจำหมวด ถ้ายังไม่มีหมวดเลย */
export async function ensureCategories(db: Db, bookId: BookId): Promise<void> {
  const existing = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.bookId, bookId))
    .limit(1);
  if (existing.length) return;
  let order = 0;
  for (const c of DEFAULT_CATEGORIES) {
    const [row] = await db
      .insert(categories)
      .values({ bookId, direction: c.direction, name: c.name, isOther: !!c.isOther, sortOrder: order++ })
      .returning({ id: categories.id });
    if (c.keywords.length) {
      await db
        .insert(categoryHints)
        .values(c.keywords.map((k) => ({ bookId, keyword: k.toLowerCase(), categoryId: row.id })))
        .onConflictDoNothing();
    }
  }
}

export async function listCategories(
  db: Db,
  bookId: BookId,
  opts: { includeHidden?: boolean } = {},
): Promise<Category[]> {
  return db
    .select()
    .from(categories)
    .where(and(eq(categories.bookId, bookId), opts.includeHidden ? undefined : eq(categories.hidden, false)))
    .orderBy(asc(categories.direction), asc(categories.isOther), asc(categories.sortOrder), asc(categories.id));
}

async function getCategory(db: Db, bookId: BookId, id: number): Promise<Category> {
  const [c] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.bookId, bookId), eq(categories.id, id)));
  if (!c) throw new UserError("ไม่พบหมวดนี้");
  return c;
}

async function otherCategory(db: Db, bookId: BookId, direction: Direction): Promise<Category> {
  const [c] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.bookId, bookId), eq(categories.direction, direction), eq(categories.isOther, true)));
  if (!c) throw new Error(`missing "other" category for ${direction}`);
  return c;
}

function cleanName(name: string) {
  const n = name.trim().replace(/\s+/g, " ");
  if (!n) throw new UserError("ใส่ชื่อหมวดก่อน");
  if (n.length > 40) throw new UserError("ชื่อหมวดยาวเกินไป");
  return n;
}

export async function createCategory(db: Db, bookId: BookId, direction: Direction, name: string): Promise<Category> {
  const n = cleanName(name);
  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${categories.sortOrder}), 0)` })
    .from(categories)
    .where(eq(categories.bookId, bookId));
  const [row] = await db
    .insert(categories)
    .values({ bookId, direction, name: n, sortOrder: Number(max) + 1 })
    .returning();
  return row;
}

export async function renameCategory(db: Db, bookId: BookId, id: number, name: string): Promise<void> {
  await getCategory(db, bookId, id);
  await db
    .update(categories)
    .set({ name: cleanName(name) })
    .where(and(eq(categories.bookId, bookId), eq(categories.id, id)));
}

/** หมวดลบไม่ได้ มีแต่ซ่อน และหมวด "อื่น ๆ" ซ่อนไม่ได้ */
export async function setCategoryHidden(db: Db, bookId: BookId, id: number, hidden: boolean): Promise<void> {
  const c = await getCategory(db, bookId, id);
  if (c.isOther && hidden) throw new UserError("หมวด “อื่น ๆ” ซ่อนไม่ได้");
  await db
    .update(categories)
    .set({ hidden })
    .where(and(eq(categories.bookId, bookId), eq(categories.id, id)));
}

/** เดาหมวดจากรายละเอียด: ตรงทั้งคำก่อน แล้วค่อยหาคำจำหมวดที่ยาวที่สุดที่อยู่ในรายละเอียด */
export async function guessCategory(
  db: Db,
  bookId: BookId,
  note: string | null,
  direction: Direction,
): Promise<Category> {
  const key = note ? hintKey(note) : "";
  if (key) {
    const rows = await db
      .select({ keyword: categoryHints.keyword, learned: categoryHints.learned, cat: categories })
      .from(categoryHints)
      .innerJoin(categories, eq(categoryHints.categoryId, categories.id))
      .where(
        and(
          eq(categoryHints.bookId, bookId),
          eq(categories.bookId, bookId),
          eq(categories.direction, direction),
          eq(categories.hidden, false),
          sql`instr(${key}, ${categoryHints.keyword}) > 0`,
        ),
      );
    const exact = rows.find((r) => r.keyword === key);
    if (exact) return exact.cat;
    const best = rows.sort((a, b) => b.keyword.length - a.keyword.length || Number(b.learned) - Number(a.learned))[0];
    if (best) return best.cat;
  }
  return otherCategory(db, bookId, direction);
}

async function learnHint(db: Db, bookId: BookId, note: string | null, categoryId: number) {
  const key = note ? hintKey(note) : "";
  if (!key) return;
  await db
    .insert(categoryHints)
    .values({ bookId, keyword: key, categoryId, learned: true })
    .onConflictDoUpdate({ target: [categoryHints.bookId, categoryHints.keyword], set: { categoryId, learned: true } });
}

/* ───────────── ตั้งค่า ───────────── */

export async function getPeriodStartDay(db: Db, bookId: BookId): Promise<number> {
  const [row] = await db
    .select()
    .from(settings)
    .where(and(eq(settings.bookId, bookId), eq(settings.key, "periodStartDay")));
  return row ? clampStartDay(Number(row.value)) : 1;
}

export async function setPeriodStartDay(db: Db, bookId: BookId, day: number): Promise<void> {
  if (!Number.isInteger(day) || day < 1 || day > 28) throw new UserError("วันเริ่มรอบต้องเป็น 1–28");
  await db
    .insert(settings)
    .values({ bookId, key: "periodStartDay", value: String(day) })
    .onConflictDoUpdate({ target: [settings.bookId, settings.key], set: { value: String(day) } });
}

/* ───────────── รายการ ───────────── */

export type EntryView = Entry & { categoryName: string };

async function withCategoryNames(db: Db, bookId: BookId, rows: Entry[]): Promise<EntryView[]> {
  if (!rows.length) return [];
  const ids = [...new Set(rows.map((r) => r.categoryId))];
  const cats = await db
    .select()
    .from(categories)
    .where(and(eq(categories.bookId, bookId), inArray(categories.id, ids)));
  const names = new Map(cats.map((c) => [c.id, c.name]));
  return rows.map((r) => ({ ...r, categoryName: names.get(r.categoryId) ?? "?" }));
}

export type QuickAddResult = { created: EntryView[]; leftover: string | null };

/** จดด่วน: แยกข้อความ เดาหมวด แล้วบันทึกทันที */
export async function quickAdd(
  db: Db,
  bookId: BookId,
  input: { text: string; date?: IsoDate; defaultDirection?: Direction; source?: Source; now?: Date },
): Promise<QuickAddResult> {
  const parsed = parseQuickEntry(input.text, input.defaultDirection ?? "expense");
  if (!parsed.items.length) {
    throw new UserError(
      parsed.leftover ? `ไม่พบจำนวนเงินใน “${parsed.leftover}” ลองพิมพ์แบบ “ข้าวมันไก่ 60”` : "พิมพ์รายการก่อน เช่น “ข้าวมันไก่ 60”",
    );
  }
  const today = todayInBangkok(input.now);
  let date = input.date && isIsoDate(input.date) ? input.date : today;
  if (parsed.dayOffset !== null) date = addDays(today, parsed.dayOffset);

  const rows: Entry[] = [];
  for (const item of parsed.items) {
    const cat = await guessCategory(db, bookId, item.note, item.direction);
    const [row] = await db
      .insert(entries)
      .values({
        bookId,
        direction: item.direction,
        amount: item.amount,
        categoryId: cat.id,
        note: item.note,
        entryDate: date,
        source: input.source ?? "web",
        createdAt: (input.now ?? new Date()).getTime(),
      })
      .returning();
    rows.push(row);
  }
  return { created: await withCategoryNames(db, bookId, rows), leftover: parsed.leftover };
}

export async function getEntry(db: Db, bookId: BookId, id: number): Promise<EntryView> {
  const [row] = await db
    .select()
    .from(entries)
    .where(and(eq(entries.bookId, bookId), eq(entries.id, id)));
  if (!row) throw new UserError("ไม่พบรายการนี้");
  return (await withCategoryNames(db, bookId, [row]))[0];
}

export type EntryPatch = {
  amount?: number;
  direction?: Direction;
  categoryId?: number;
  note?: string | null;
  entryDate?: IsoDate;
};

/** แก้รายการ — ถ้าเปลี่ยนหมวด ระบบจำไว้เป็นคำจำหมวด */
export async function updateEntry(db: Db, bookId: BookId, id: number, patch: EntryPatch): Promise<EntryView> {
  const current = await getEntry(db, bookId, id);
  const next: Partial<Entry> = {};
  if (patch.amount !== undefined) {
    if (!Number.isInteger(patch.amount) || patch.amount <= 0) throw new UserError("จำนวนเงินต้องมากกว่า 0");
    next.amount = patch.amount;
  }
  if (patch.note !== undefined) next.note = patch.note?.trim() || null;
  if (patch.entryDate !== undefined) {
    if (!isIsoDate(patch.entryDate)) throw new UserError("วันที่ไม่ถูกต้อง");
    next.entryDate = patch.entryDate;
  }
  const direction = patch.direction ?? current.direction;
  next.direction = direction;

  let categoryId = patch.categoryId ?? current.categoryId;
  const cat = await getCategory(db, bookId, categoryId);
  if (patch.categoryId !== undefined && patch.categoryId !== current.categoryId && cat.hidden) {
    throw new UserError("หมวดนี้ถูกซ่อนอยู่ เลือกหมวดอื่น");
  }
  if (cat.direction !== direction) {
    // เปลี่ยนทิศทางแล้วหมวดเดิมใช้ไม่ได้ → เดาใหม่
    categoryId = (await guessCategory(db, bookId, next.note ?? current.note, direction)).id;
  }
  next.categoryId = categoryId;

  await db
    .update(entries)
    .set(next)
    .where(and(eq(entries.bookId, bookId), eq(entries.id, id)));
  if (patch.categoryId !== undefined && patch.categoryId !== current.categoryId && categoryId === patch.categoryId) {
    await learnHint(db, bookId, next.note ?? current.note, categoryId);
  }
  return getEntry(db, bookId, id);
}

/** ลบ = ย้ายไปถังขยะ */
export async function trashEntries(db: Db, bookId: BookId, ids: number[], now = new Date()): Promise<void> {
  if (!ids.length) return;
  await db
    .update(entries)
    .set({ deletedAt: now.getTime() })
    .where(and(eq(entries.bookId, bookId), inArray(entries.id, ids), isNull(entries.deletedAt)));
}

export async function restoreEntries(db: Db, bookId: BookId, ids: number[]): Promise<void> {
  if (!ids.length) return;
  await db
    .update(entries)
    .set({ deletedAt: null })
    .where(and(eq(entries.bookId, bookId), inArray(entries.id, ids)));
}

/** ลบถาวรรายการที่อยู่ในถังขยะเกิน 30 วัน (ทุกสมุด — เป็นงานดูแลระบบ ไม่ได้อ่านข้อมูลออกมา) */
export async function purgeTrash(db: Db, now = new Date()): Promise<void> {
  await db
    .delete(entries)
    .where(and(isNotNull(entries.deletedAt), lt(entries.deletedAt, now.getTime() - TRASH_DAYS * DAY_MS)));
}

export async function listTrash(
  db: Db,
  bookId: BookId,
  now = new Date(),
): Promise<(EntryView & { purgeInDays: number })[]> {
  await purgeTrash(db, now);
  const rows = await db
    .select()
    .from(entries)
    .where(and(eq(entries.bookId, bookId), isNotNull(entries.deletedAt)))
    .orderBy(desc(entries.deletedAt));
  return (await withCategoryNames(db, bookId, rows)).map((r) => ({
    ...r,
    purgeInDays: Math.max(0, Math.ceil((r.deletedAt! + TRASH_DAYS * DAY_MS - now.getTime()) / DAY_MS)),
  }));
}

export type EntryFilter = {
  from?: IsoDate;
  to?: IsoDate;
  q?: string;
  categoryId?: number;
  direction?: Direction;
  limit?: number;
};

export async function listEntries(db: Db, bookId: BookId, f: EntryFilter = {}): Promise<EntryView[]> {
  const conds = [eq(entries.bookId, bookId), isNull(entries.deletedAt)];
  if (f.from) conds.push(gte(entries.entryDate, f.from));
  if (f.to) conds.push(lte(entries.entryDate, f.to));
  if (f.categoryId) conds.push(eq(entries.categoryId, f.categoryId));
  if (f.direction) conds.push(eq(entries.direction, f.direction));
  if (f.q?.trim()) {
    const q = `%${f.q.trim().replace(/[%_]/g, "")}%`;
    const catIds = (
      await db
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.bookId, bookId), like(categories.name, q)))
    ).map(
      (c) => c.id,
    );
    conds.push(catIds.length ? or(like(entries.note, q), inArray(entries.categoryId, catIds))! : like(entries.note, q));
  }
  const rows = await db
    .select()
    .from(entries)
    .where(and(...conds))
    .orderBy(desc(entries.entryDate), desc(entries.createdAt), desc(entries.id))
    .limit(f.limit ?? 500);
  return withCategoryNames(db, bookId, rows);
}

/* ───────────── สรุป ───────────── */

export type CategoryTotal = {
  categoryId: number;
  name: string;
  direction: Direction;
  total: number;
  previous: number;
  /** % เปลี่ยนจากรอบก่อน ; null ถ้ารอบก่อนเป็น 0 */
  changePct: number | null;
};

export type Summary = {
  period: Period;
  previousPeriod: Period;
  income: number;
  expense: number;
  balance: number;
  previousExpense: number;
  expenseChangePct: number | null;
  byCategory: CategoryTotal[];
};

async function totalsByCategory(db: Db, bookId: BookId, p: Period) {
  return db
    .select({ categoryId: entries.categoryId, total: sql<number>`sum(${entries.amount})` })
    .from(entries)
    .where(
      and(
        eq(entries.bookId, bookId),
        isNull(entries.deletedAt),
        gte(entries.entryDate, p.start),
        lte(entries.entryDate, p.end),
      ),
    )
    .groupBy(entries.categoryId);
}

function pct(now: number, before: number): number | null {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}

export async function getSummary(
  db: Db,
  bookId: BookId,
  opts: { date?: IsoDate; now?: Date } = {},
): Promise<Summary> {
  const startDay = await getPeriodStartDay(db, bookId);
  const period = periodContaining(opts.date ?? todayInBangkok(opts.now), startDay);
  const prev = previousPeriod(period, startDay);
  const [cur, before, cats] = await Promise.all([
    totalsByCategory(db, bookId, period),
    totalsByCategory(db, bookId, prev),
    listCategories(db, bookId, { includeHidden: true }),
  ]);
  const curMap = new Map(cur.map((r) => [r.categoryId, Number(r.total)]));
  const prevMap = new Map(before.map((r) => [r.categoryId, Number(r.total)]));

  const byCategory: CategoryTotal[] = cats
    .filter((c) => curMap.has(c.id) || prevMap.has(c.id))
    .map((c) => {
      const total = curMap.get(c.id) ?? 0;
      const previous = prevMap.get(c.id) ?? 0;
      return { categoryId: c.id, name: c.name, direction: c.direction, total, previous, changePct: pct(total, previous) };
    })
    .sort((a, b) => b.total - a.total);

  const sum = (d: Direction, key: "total" | "previous") =>
    byCategory.filter((c) => c.direction === d).reduce((s, c) => s + c[key], 0);
  const income = sum("income", "total");
  const expense = sum("expense", "total");
  const previousExpense = sum("expense", "previous");
  return {
    period,
    previousPeriod: prev,
    income,
    expense,
    balance: income - expense,
    previousExpense,
    expenseChangePct: pct(expense, previousExpense),
    byCategory,
  };
}

/* ───────────── Export ───────────── */

function csvCell(v: string | number) {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV พร้อม BOM ให้ Excel อ่านภาษาไทยไม่เพี้ยน */
export async function exportCsv(db: Db, bookId: BookId, f: { from?: IsoDate; to?: IsoDate }): Promise<string> {
  const rows = (await listEntries(db, bookId, { ...f, limit: 100_000 })).reverse();
  const sourceName = { web: "เว็บ", line: "LINE", claude: "Claude" } as const;
  const lines = [
    ["วันที่", "ทิศทาง", "หมวด", "รายละเอียด", "จำนวนเงิน", "ช่องทาง"],
    ...rows.map((r) => [
      r.entryDate,
      r.direction === "income" ? "รายรับ" : "รายจ่าย",
      r.categoryName,
      r.note ?? "",
      (r.amount / 100).toFixed(2),
      sourceName[r.source],
    ]),
  ];
  return "﻿" + lines.map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

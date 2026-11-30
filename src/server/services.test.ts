import { beforeEach, describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import * as s from "./services";
import * as m from "./members";

function freshDb(): s.Db {
  const sqlite = new Database(":memory:");
  const dir = path.resolve(import.meta.dirname, "../../drizzle");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) {
      if (stmt.trim()) sqlite.exec(stmt);
    }
  }
  sqlite.pragma("foreign_keys = ON"); // เหมือน D1
  return drizzle(sqlite, { schema }) as unknown as s.Db;
}

/** สร้างสมาชิกพร้อมสมุด แบบเดียวกับตอนสมัคร */
async function addMember(db: s.Db, id: string, role: "admin" | "member" = "member") {
  const t = new Date("2026-01-01T00:00:00Z");
  await db.insert(schema.user).values({ id, name: id, email: `${id}@example.com`, role, createdAt: t, updatedAt: t });
  return (await m.getOrCreateBook(db, { id, name: id })).id;
}

const NOW = new Date("2026-11-30T05:00:00Z"); // 12:00 เวลาไทย

let db: s.Db;
let book: number;
beforeEach(async () => {
  db = freshDb();
  book = await addMember(db, "voltsrave", "admin");
});

describe("quickAdd", () => {
  it("จดหลายรายการ เดาหมวด และใช้วันนี้ตามเวลาไทย", async () => {
    const { created, leftover } = await s.quickAdd(db, book, { text: "ข้าวมันไก่ 60 กาแฟ 55", now: NOW });
    expect(leftover).toBeNull();
    expect(created.map((e) => [e.note, e.amount, e.categoryName, e.entryDate, e.source])).toEqual([
      ["ข้าวมันไก่", 6000, "อาหาร", "2026-11-30", "web"],
      ["กาแฟ", 5500, "เครื่องดื่ม", "2026-11-30", "web"],
    ]);
  });

  it("รายรับลงหมวดรายรับ และรายการไม่มีชื่อลง อื่น ๆ", async () => {
    const { created } = await s.quickAdd(db, book, { text: "เงินเดือนเข้า 28,000\n60", now: NOW });
    expect(created.map((e) => [e.direction, e.categoryName])).toEqual([
      ["income", "เงินเดือน"],
      ["expense", "อื่น ๆ"],
    ]);
  });

  it("คำว่าเมื่อวานชนะวันที่ที่เลือกไว้", async () => {
    const { created } = await s.quickAdd(db, book, { text: "เมื่อวาน แท็กซี่ 120", date: "2026-11-01", now: NOW });
    expect(created[0].entryDate).toBe("2026-11-29");
    expect(created[0].categoryName).toBe("เดินทาง");
  });

  it("ไม่มีจำนวนเงินเลย แจ้งข้อผิดพลาดเป็นภาษาไทย", async () => {
    await expect(s.quickAdd(db, book, { text: "กาแฟ", now: NOW })).rejects.toThrow(/ไม่พบจำนวนเงิน/);
  });

  it("คำที่ยาวที่สุดชนะ: ค่าน้ำ เป็นบิล ไม่ใช่เครื่องดื่ม", async () => {
    const { created } = await s.quickAdd(db, book, { text: "ค่าน้ำ 350", now: NOW });
    expect(created[0].categoryName).toBe("บิลและค่าบริการ");
  });
});

describe("แก้หมวดแล้วระบบจำ", () => {
  it("ครั้งต่อไปเดาตามที่แก้", async () => {
    const cats = await s.listCategories(db, book);
    const snack = await s.createCategory(db, book, "expense", "ของว่าง");
    const { created } = await s.quickAdd(db, book, { text: "ชาไข่มุก 45", now: NOW });
    expect(created[0].categoryName).toBe("เครื่องดื่ม");
    await s.updateEntry(db, book, created[0].id, { categoryId: snack.id });
    const again = await s.quickAdd(db, book, { text: "ชาไข่มุก 2 แก้ว 90", now: NOW });
    expect(again.created[0].categoryName).toBe("ของว่าง");
    expect(cats.length).toBeGreaterThan(5);
  });

  it("เปลี่ยนทิศทาง หมวดเปลี่ยนตาม", async () => {
    const { created } = await s.quickAdd(db, book, { text: "ขายของ 500", now: NOW });
    const e = await s.updateEntry(db, book, created[0].id, { direction: "income" });
    expect(e.categoryName).toBe("รายได้เสริม");
  });
});

describe("หมวดที่ซ่อน", () => {
  it("ซ่อนแล้วไม่ถูกเดา แต่รายการเก่ายังนับในสรุป และ อื่น ๆ ซ่อนไม่ได้", async () => {
    const { created } = await s.quickAdd(db, book, { text: "หนัง 200", now: NOW });
    await s.setCategoryHidden(db, book, created[0].categoryId, true);
    const again = await s.quickAdd(db, book, { text: "หนัง 200", now: NOW });
    expect(again.created[0].categoryName).toBe("อื่น ๆ");
    const sum = await s.getSummary(db, book, { now: NOW });
    expect(sum.byCategory.find((c) => c.name === "บันเทิง")?.total).toBe(20000);
    const other = (await s.listCategories(db, book)).find((c) => c.isOther)!;
    await expect(s.setCategoryHidden(db, book, other.id, true)).rejects.toThrow(/ซ่อนไม่ได้/);
  });
});

describe("ถังขยะ", () => {
  it("ลบ กู้คืน และลบถาวรหลัง 30 วัน", async () => {
    const { created } = await s.quickAdd(db, book, { text: "ข้าว 50 น้ำ 10", now: NOW });
    const ids = created.map((e) => e.id);
    await s.trashEntries(db, book, ids, NOW);
    expect(await s.listEntries(db, book)).toHaveLength(0);
    expect((await s.getSummary(db, book, { now: NOW })).expense).toBe(0);
    expect((await s.listTrash(db, book, NOW))[0].purgeInDays).toBe(30);
    await s.restoreEntries(db, book, [ids[0]]);
    expect(await s.listEntries(db, book)).toHaveLength(1);
    expect(await s.listTrash(db, book, new Date(NOW.getTime() + 31 * 86400000))).toHaveLength(0);
  });
});

describe("สรุป", () => {
  it("รับ จ่าย คงเหลือ และเทียบรอบก่อน", async () => {
    await s.quickAdd(db, book, { text: "ข้าว 100", date: "2026-10-15", now: NOW });
    await s.quickAdd(db, book, { text: "ข้าว 115 กาแฟ 50 เงินเดือน 1000", date: "2026-11-10", now: NOW });
    const sum = await s.getSummary(db, book, { now: NOW });
    expect(sum.period).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect([sum.income, sum.expense, sum.balance]).toEqual([100000, 16500, 83500]);
    expect(sum.byCategory.find((c) => c.name === "อาหาร")).toMatchObject({ total: 11500, previous: 10000, changePct: 15 });
    expect(sum.expenseChangePct).toBe(65);
  });

  it("ใช้วันเริ่มรอบที่ตั้งไว้", async () => {
    await s.setPeriodStartDay(db, book, 25);
    const sum = await s.getSummary(db, book, { now: NOW });
    expect(sum.period).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    await expect(s.setPeriodStartDay(db, book, 31)).rejects.toThrow();
  });
});

describe("ค้นหาและ export", () => {
  it("ค้นจากรายละเอียดหรือชื่อหมวด", async () => {
    await s.quickAdd(db, book, { text: "ข้าวมันไก่ 60 กาแฟ 55 แท็กซี่ 120", now: NOW });
    expect((await s.listEntries(db, book, { q: "กาแฟ" })).map((e) => e.note)).toEqual(["กาแฟ"]);
    expect((await s.listEntries(db, book, { q: "เดินทาง" })).map((e) => e.note)).toEqual(["แท็กซี่"]);
  });

  it("CSV มี BOM หัวตารางไทย และ escape เครื่องหมายคำพูด", async () => {
    await s.quickAdd(db, book, { text: 'ขนม "ปัง", เนย 35', now: NOW });
    const csv = await s.exportCsv(db, book, {});
    expect(csv.startsWith("﻿วันที่,ทิศทาง,หมวด,รายละเอียด,จำนวนเงิน,ช่องทาง\r\n")).toBe(true);
    expect(csv).toContain('2026-11-30,รายจ่าย,อาหาร,"ขนม ""ปัง"", เนย",35.00,เว็บ');
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq } from "drizzle-orm";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import * as s from "./services";
import * as m from "./members";

const DIR = path.resolve(import.meta.dirname, "../../drizzle");
const MIGRATIONS = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();

function applyMigration(sqlite: Database.Database, file: string) {
  for (const stmt of readFileSync(path.join(DIR, file), "utf8").split("--> statement-breakpoint")) {
    if (stmt.trim()) sqlite.exec(stmt);
  }
}

function freshDb(): s.Db {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  MIGRATIONS.forEach((f) => applyMigration(sqlite, f));
  return drizzle(sqlite, { schema }) as unknown as s.Db;
}

const NOW = new Date("2026-11-30T05:00:00Z");
const DAY = 86_400_000;

async function addMember(db: s.Db, id: string, role: "admin" | "member" = "member") {
  await db.insert(schema.user).values({ id, name: id, email: `${id}@example.com`, role, createdAt: NOW, updatedAt: NOW });
  return (await m.getOrCreateBook(db, { id, name: id })).id;
}

let db: s.Db;
let adminBook: number;
let bobBook: number;
beforeEach(async () => {
  db = freshDb();
  adminBook = await addMember(db, "admin", "admin");
  bobBook = await addMember(db, "bob");
});

describe("สมุดแยกกัน — ห้ามเห็นข้อมูลข้ามสมุด", () => {
  it("แต่ละคนได้หมวดตั้งต้นของตัวเอง", async () => {
    const a = await s.listCategories(db, adminBook);
    const b = await s.listCategories(db, bobBook);
    expect(a.length).toBe(b.length);
    expect(a.every((c) => c.bookId === adminBook)).toBe(true);
    expect(new Set([...a, ...b].map((c) => c.id)).size).toBe(a.length + b.length);
  });

  it("รายการ สรุป ค้นหา CSV และถังขยะ เห็นแค่ของตัวเอง", async () => {
    await s.quickAdd(db, adminBook, { text: "กาแฟ 55 เงินเดือน 80000", now: NOW });
    const { created } = await s.quickAdd(db, bobBook, { text: "ข้าวมันไก่ 60 กาแฟลับ 99", now: NOW });
    await s.trashEntries(db, bobBook, [created[1].id], NOW);

    expect((await s.listEntries(db, adminBook)).map((e) => e.note).sort()).toEqual(["กาแฟ", "เงินเดือน"]);
    expect((await s.listEntries(db, bobBook)).map((e) => e.note)).toEqual(["ข้าวมันไก่"]);
    expect(await s.listEntries(db, adminBook, { q: "ข้าวมันไก่" })).toHaveLength(0);
    expect(await s.listTrash(db, adminBook, NOW)).toHaveLength(0);
    expect(await s.listTrash(db, bobBook, NOW)).toHaveLength(1);

    const sa = await s.getSummary(db, adminBook, { now: NOW });
    const sb = await s.getSummary(db, bobBook, { now: NOW });
    expect([sa.income, sa.expense]).toEqual([8_000_000, 5500]);
    expect([sb.income, sb.expense]).toEqual([0, 6000]);

    const csv = await s.exportCsv(db, adminBook, {});
    expect(csv).not.toContain("ข้าวมันไก่");
    expect(csv).not.toContain("กาแฟลับ");
  });

  it("เดา id ของคนอื่นแล้วอ่าน แก้ ลบ กู้ ไม่ได้", async () => {
    const { created } = await s.quickAdd(db, bobBook, { text: "ค่าหมอ 1500", now: NOW });
    const id = created[0].id;
    await expect(s.getEntry(db, adminBook, id)).rejects.toThrow(/ไม่พบรายการ/);
    await expect(s.updateEntry(db, adminBook, id, { amount: 1 })).rejects.toThrow(/ไม่พบรายการ/);
    await s.trashEntries(db, adminBook, [id], NOW);
    expect((await s.getEntry(db, bobBook, id)).deletedAt).toBeNull();
    await s.trashEntries(db, bobBook, [id], NOW);
    await s.restoreEntries(db, adminBook, [id]);
    expect((await s.getEntry(db, bobBook, id)).deletedAt).not.toBeNull();
    expect((await s.getEntry(db, bobBook, id)).amount).toBe(150000);
  });

  it("ใช้หมวดของสมุดอื่นไม่ได้ แก้ชื่อ/ซ่อนหมวดของคนอื่นไม่ได้", async () => {
    const { created } = await s.quickAdd(db, adminBook, { text: "ข้าว 50", now: NOW });
    const bobFood = (await s.listCategories(db, bobBook)).find((c) => c.name === "อาหาร")!;
    await expect(s.updateEntry(db, adminBook, created[0].id, { categoryId: bobFood.id })).rejects.toThrow(/ไม่พบหมวด/);
    await expect(s.renameCategory(db, adminBook, bobFood.id, "แฮก")).rejects.toThrow(/ไม่พบหมวด/);
    await expect(s.setCategoryHidden(db, adminBook, bobFood.id, true)).rejects.toThrow(/ไม่พบหมวด/);
    expect((await s.listCategories(db, bobBook)).find((c) => c.id === bobFood.id)?.name).toBe("อาหาร");
  });

  it("คำจำหมวดและวันเริ่มรอบแยกกัน", async () => {
    const snack = await s.createCategory(db, bobBook, "expense", "ของว่าง");
    const { created } = await s.quickAdd(db, bobBook, { text: "ชาไข่มุก 45", now: NOW });
    await s.updateEntry(db, bobBook, created[0].id, { categoryId: snack.id });
    expect((await s.quickAdd(db, bobBook, { text: "ชาไข่มุก 45", now: NOW })).created[0].categoryName).toBe("ของว่าง");
    expect((await s.quickAdd(db, adminBook, { text: "ชาไข่มุก 45", now: NOW })).created[0].categoryName).toBe("เครื่องดื่ม");

    await s.setPeriodStartDay(db, bobBook, 25);
    expect(await s.getPeriodStartDay(db, bobBook)).toBe(25);
    expect(await s.getPeriodStartDay(db, adminBook)).toBe(1);
  });
});

describe("ลิงก์เชิญ", () => {
  it("ใช้ได้ครั้งเดียว", async () => {
    const { token } = await m.createInvite(db, "admin", NOW);
    expect(await m.isInviteValid(db, token, NOW)).toBe(true);
    await m.consumeInvite(db, token, NOW);
    expect(await m.isInviteValid(db, token, NOW)).toBe(false);
    await expect(m.consumeInvite(db, token, NOW)).rejects.toThrow(/ใช้ไปแล้วหรือหมดอายุ/);
  });

  it("หมดอายุใน 7 วัน และไม่เก็บโทเค็นตรง ๆ", async () => {
    const { token } = await m.createInvite(db, "admin", NOW);
    expect(await m.isInviteValid(db, token, new Date(NOW.getTime() + 6 * DAY))).toBe(true);
    expect(await m.isInviteValid(db, token, new Date(NOW.getTime() + 7 * DAY + 1))).toBe(false);
    const rows = await db.select().from(schema.invites);
    expect(rows[0].tokenHash).not.toContain(token);
    expect(await m.isInviteValid(db, "เดามั่ว", NOW)).toBe(false);
  });

  it("สมาชิกทั่วไปสร้างลิงก์เชิญหรือดูรายชื่อไม่ได้", async () => {
    await expect(m.createInvite(db, "bob", NOW)).rejects.toThrow(/เฉพาะผู้ดูแล/);
    await expect(m.listMembers(db, "bob", NOW)).rejects.toThrow(/เฉพาะผู้ดูแล/);
    await expect(m.deactivateMember(db, "bob", "admin", NOW)).rejects.toThrow(/เฉพาะผู้ดูแล/);
  });

  it("ยกเลิกลิงก์ที่ยังไม่ใช้ได้", async () => {
    const { token } = await m.createInvite(db, "admin", NOW);
    const [pending] = await m.listPendingInvites(db, "admin", NOW);
    await m.revokeInvite(db, "admin", pending.id);
    expect(await m.isInviteValid(db, token, NOW)).toBe(false);
  });
});

describe("ปิดบัญชีสมาชิก", () => {
  it("ปิด เปิดคืน และลบถาวรพร้อมสมุดหลัง 30 วัน", async () => {
    await s.quickAdd(db, bobBook, { text: "ข้าว 50", now: NOW });
    await expect(m.deactivateMember(db, "admin", "admin", NOW)).rejects.toThrow(/ตัวเอง/);

    await m.deactivateMember(db, "admin", "bob", NOW);
    let bob = (await m.listMembers(db, "admin", NOW)).find((x) => x.id === "bob")!;
    expect(bob.deleteInDays).toBe(30);

    await m.reactivateMember(db, "admin", "bob");
    bob = (await m.listMembers(db, "admin", NOW)).find((x) => x.id === "bob")!;
    expect(bob.deactivatedAt).toBeNull();

    await m.deactivateMember(db, "admin", "bob", NOW);
    const later = new Date(NOW.getTime() + 31 * DAY);
    expect((await m.listMembers(db, "admin", later)).map((x) => x.id)).toEqual(["admin"]);
    expect(await db.select().from(schema.books)).toHaveLength(1);
    expect(await s.listEntries(db, bobBook)).toHaveLength(0);
    expect(await s.listCategories(db, adminBook)).not.toHaveLength(0);
  });
});

describe("ย้ายข้อมูลจากแอปคนเดียว (migration 0001)", () => {
  it("ข้อมูลเดิมทั้งหมดย้ายเข้าสมุดของผู้ดูแล", async () => {
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    applyMigration(sqlite, MIGRATIONS[0]);
    // ข้อมูลแบบที่มีอยู่จริงบน production ก่อนอัปเกรด
    sqlite.exec(`
      INSERT INTO user (id, name, email, email_verified, created_at, updated_at)
        VALUES ('owner', 'โวลต์', 'v@example.com', 0, 1764460800000, 1764460800000);
      INSERT INTO categories (id, direction, name, is_other, sort_order) VALUES
        (1, 'expense', 'อาหาร', 0, 0), (2, 'expense', 'อื่น ๆ', 1, 1), (3, 'income', 'อื่น ๆ', 1, 2), (4, 'income', 'เงินเดือน', 0, 3);
      INSERT INTO category_hints (keyword, category_id, learned) VALUES ('ข้าว', 1, 0), ('ค่าบ้าน', 2, 1);
      INSERT INTO settings (key, value) VALUES ('periodStartDay', '25');
      INSERT INTO entries (direction, amount, category_id, note, entry_date) VALUES
        ('expense', 2200000, 2, 'ค่าบ้าน', '2026-11-30'), ('income', 8000000, 4, 'เงินเดือน', '2026-11-30');
    `);
    for (const f of MIGRATIONS.slice(1)) applyMigration(sqlite, f);
    const mdb = drizzle(sqlite, { schema }) as unknown as s.Db;

    const [owner] = await mdb.select().from(schema.user);
    expect(owner.role).toBe("admin");
    const [book] = await mdb.select().from(schema.books);
    expect(book).toMatchObject({ ownerId: "owner", name: "สมุดของ โวลต์" });
    expect(await m.getOrCreateBook(mdb, owner)).toEqual(book); // ไม่สร้างเล่มซ้ำ

    const list = await s.listEntries(mdb, book.id);
    expect(list.map((e) => [e.note, e.categoryName])).toEqual(
      expect.arrayContaining([
        ["ค่าบ้าน", "อื่น ๆ"],
        ["เงินเดือน", "เงินเดือน"],
      ]),
    );
    expect(await s.getPeriodStartDay(mdb, book.id)).toBe(25);
    // คำจำหมวดที่เคยสอนไว้ยังใช้ได้
    expect((await s.quickAdd(mdb, book.id, { text: "ค่าบ้าน 22000", now: NOW })).created[0].categoryName).toBe("อื่น ๆ");
    expect((await s.quickAdd(mdb, book.id, { text: "ข้าว 50", now: NOW })).created[0].categoryName).toBe("อาหาร");
    expect(sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);

    // คนที่สมัครทีหลังได้สมุดใหม่ ไม่เห็นข้อมูลเดิม
    await mdb.insert(schema.user).values({ id: "new", name: "new", email: "n@example.com", createdAt: NOW, updatedAt: NOW });
    const nb = await m.getOrCreateBook(mdb, { id: "new", name: "new" });
    expect(await s.listEntries(mdb, nb.id)).toHaveLength(0);
    const [newbie] = await mdb.select().from(schema.user).where(eq(schema.user.id, "new"));
    expect(newbie.role).toBe("member");
  });

  it("ฐานข้อมูลว่าง (ติดตั้งใหม่) ย้ายได้ไม่พัง", () => {
    expect(() => freshDb()).not.toThrow();
  });
});

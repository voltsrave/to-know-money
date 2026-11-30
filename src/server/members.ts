/**
 * สมาชิก สมุด และลิงก์เชิญ (ADR 0004)
 * ผู้ดูแลเห็นแค่ชื่อและอีเมลของสมาชิก — ไม่มีฟังก์ชันไหนในไฟล์นี้อ่านรายการในสมุดของคนอื่น
 */
import { and, asc, eq, gt, isNotNull, isNull, lt } from "drizzle-orm";
import { books, invites, session, user, type Book, type Member } from "./schema";
import { ensureCategories, UserError, type Db } from "./services";

const DAY_MS = 24 * 60 * 60 * 1000;
export const INVITE_DAYS = 7;
export const DEACTIVATED_DAYS = 30;

/* ───────────── สมุด ───────────── */

/** สมุดของสมาชิก (ตอนนี้คนละหนึ่งเล่ม) — ถ้ายังไม่มีจะสร้างให้พร้อมหมวดตั้งต้น */
export async function getOrCreateBook(db: Db, member: Pick<Member, "id" | "name">): Promise<Book> {
  const [existing] = await db.select().from(books).where(eq(books.ownerId, member.id)).orderBy(asc(books.id)).limit(1);
  if (existing) return existing;
  const [book] = await db
    .insert(books)
    .values({ ownerId: member.id, name: `สมุดของ ${member.name}`.slice(0, 60), createdAt: Date.now() })
    .returning();
  await ensureCategories(db, book.id);
  return book;
}

/* ───────────── ลิงก์เชิญ ───────────── */

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function requireAdmin(db: Db, actorId: string): Promise<Member> {
  const [actor] = await db.select().from(user).where(eq(user.id, actorId));
  if (!actor || actor.role !== "admin" || actor.deactivatedAt) throw new UserError("เฉพาะผู้ดูแลเท่านั้น");
  return actor;
}

/** สร้างลิงก์เชิญ — คืนโทเค็นครั้งเดียว ฐานข้อมูลเก็บแค่ hash */
export async function createInvite(db: Db, actorId: string, now = new Date()): Promise<{ token: string; expiresAt: number }> {
  await requireAdmin(db, actorId);
  const token = randomToken();
  const expiresAt = now.getTime() + INVITE_DAYS * DAY_MS;
  await db.insert(invites).values({
    tokenHash: await sha256(token),
    createdBy: actorId,
    createdAt: now.getTime(),
    expiresAt,
  });
  return { token, expiresAt };
}

/** ตรวจว่าลิงก์เชิญยังใช้ได้ (ยังไม่ใช้และยังไม่หมดอายุ) */
export async function isInviteValid(db: Db, token: string, now = new Date()): Promise<boolean> {
  if (!token || token.length > 100) return false;
  const [row] = await db
    .select({ id: invites.id })
    .from(invites)
    .where(and(eq(invites.tokenHash, await sha256(token)), isNull(invites.usedAt), gt(invites.expiresAt, now.getTime())));
  return !!row;
}

/** ใช้ลิงก์เชิญแบบ atomic — สองคนกดพร้อมกัน จะผ่านได้คนเดียว */
export async function consumeInvite(db: Db, token: string, now = new Date()): Promise<void> {
  if (!token || token.length > 100) throw new UserError("ลิงก์เชิญไม่ถูกต้อง");
  const rows = await db
    .update(invites)
    .set({ usedAt: now.getTime() })
    .where(and(eq(invites.tokenHash, await sha256(token)), isNull(invites.usedAt), gt(invites.expiresAt, now.getTime())))
    .returning({ id: invites.id });
  if (!rows.length) throw new UserError("ลิงก์เชิญนี้ใช้ไปแล้วหรือหมดอายุ ขอลิงก์ใหม่จากผู้ดูแล");
}

export async function markInviteUsedBy(db: Db, token: string, userId: string): Promise<void> {
  await db
    .update(invites)
    .set({ usedBy: userId })
    .where(and(eq(invites.tokenHash, await sha256(token)), isNotNull(invites.usedAt), isNull(invites.usedBy)));
}

export async function listPendingInvites(db: Db, actorId: string, now = new Date()) {
  await requireAdmin(db, actorId);
  return db
    .select({ id: invites.id, createdAt: invites.createdAt, expiresAt: invites.expiresAt })
    .from(invites)
    .where(and(isNull(invites.usedAt), gt(invites.expiresAt, now.getTime())))
    .orderBy(asc(invites.createdAt));
}

export async function revokeInvite(db: Db, actorId: string, inviteId: number): Promise<void> {
  await requireAdmin(db, actorId);
  await db.delete(invites).where(and(eq(invites.id, inviteId), isNull(invites.usedAt)));
}

/* ───────────── สมาชิก ───────────── */

export type MemberView = Pick<Member, "id" | "name" | "email" | "role" | "createdAt" | "deactivatedAt"> & {
  deleteInDays: number | null;
};

export async function listMembers(db: Db, actorId: string, now = new Date()): Promise<MemberView[]> {
  await requireAdmin(db, actorId);
  await purgeDeactivated(db, now);
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      deactivatedAt: user.deactivatedAt,
    })
    .from(user)
    .orderBy(asc(user.createdAt));
  return rows.map((r) => ({
    ...r,
    deleteInDays: r.deactivatedAt
      ? Math.max(0, Math.ceil((r.deactivatedAt + DEACTIVATED_DAYS * DAY_MS - now.getTime()) / DAY_MS))
      : null,
  }));
}

/** ปิดบัญชีสมาชิก: เข้าไม่ได้ทันที ข้อมูลถูกลบถาวรหลัง 30 วัน */
export async function deactivateMember(db: Db, actorId: string, memberId: string, now = new Date()): Promise<void> {
  await requireAdmin(db, actorId);
  if (memberId === actorId) throw new UserError("ปิดบัญชีตัวเองไม่ได้");
  const [target] = await db.select().from(user).where(eq(user.id, memberId));
  if (!target) throw new UserError("ไม่พบสมาชิกนี้");
  if (target.role === "admin") throw new UserError("ปิดบัญชีผู้ดูแลไม่ได้");
  await db.update(user).set({ deactivatedAt: now.getTime() }).where(eq(user.id, memberId));
  await db.delete(session).where(eq(session.userId, memberId));
}

export async function reactivateMember(db: Db, actorId: string, memberId: string): Promise<void> {
  await requireAdmin(db, actorId);
  await db.update(user).set({ deactivatedAt: null }).where(eq(user.id, memberId));
}

/** ลบสมาชิกที่ปิดบัญชีเกิน 30 วัน พร้อมสมุดและข้อมูลทั้งหมด (cascade) */
export async function purgeDeactivated(db: Db, now = new Date()): Promise<void> {
  await db
    .delete(user)
    .where(
      and(
        isNotNull(user.deactivatedAt),
        lt(user.deactivatedAt, now.getTime() - DEACTIVATED_DAYS * DAY_MS),
        eq(user.role, "member"),
      ),
    );
}

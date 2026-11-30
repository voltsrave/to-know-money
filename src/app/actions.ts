"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireMember, getAuth, type Viewer } from "@/server/auth";
import { getDb } from "@/server/db";
import * as svc from "@/server/services";
import * as members from "@/server/members";
import { parseBahtInput } from "@/core/money";
import type { Direction } from "@/core/quick-entry";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/** ทุก action ทำงานในสมุดของคนที่เข้าอยู่เท่านั้น — bookId มาจาก session ไม่ได้มาจากผู้ใช้ */
async function run<T>(fn: (db: svc.Db, book: number, viewer: Viewer) => Promise<T>): Promise<ActionResult<T>> {
  const viewer = await requireMember();
  try {
    const data = await fn(await getDb(), viewer.bookId, viewer);
    refresh();
    return { ok: true, data };
  } catch (e) {
    if (e instanceof svc.UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "บันทึกไม่สำเร็จ ลองอีกครั้ง" };
  }
}

const isDirection = (v: unknown): v is Direction => v === "income" || v === "expense";

export async function quickAddAction(input: { text: string; date?: string; direction?: Direction }) {
  return run((db, book) =>
    svc.quickAdd(db, book, {
      text: String(input.text ?? "").slice(0, 2000),
      date: input.date,
      defaultDirection: isDirection(input.direction) ? input.direction : "expense",
      source: "web",
    }),
  );
}

export async function changeCategoryAction(entryId: number, categoryId: number) {
  return run((db, book) =>
    svc.updateEntry(db, book, Number(entryId), {
      categoryId: Number(categoryId),
    }),
  );
}

export async function trashAction(ids: number[]) {
  return run((db, book) => svc.trashEntries(db, book, ids.map(Number)));
}

export async function restoreAction(ids: number[]) {
  return run((db, book) => svc.restoreEntries(db, book, ids.map(Number)));
}

export async function updateEntryAction(id: number, form: FormData) {
  const amount = parseBahtInput(String(form.get("amount") ?? ""));
  if (amount === null) return { ok: false, error: "จำนวนเงินไม่ถูกต้อง" } as const;
  const direction = form.get("direction");
  const res = await run((db, book) =>
    svc.updateEntry(db, book, Number(id), {
      amount,
      direction: isDirection(direction) ? direction : undefined,
      categoryId: Number(form.get("categoryId")) || undefined,
      note: String(form.get("note") ?? ""),
      entryDate: String(form.get("entryDate") ?? ""),
    }),
  );
  return res;
}

export async function createCategoryAction(direction: Direction, name: string) {
  return run((db, book) => svc.createCategory(db, book, isDirection(direction) ? direction : "expense", String(name)));
}

export async function renameCategoryAction(id: number, name: string) {
  return run((db, book) => svc.renameCategory(db, book, Number(id), String(name)));
}

export async function setCategoryHiddenAction(id: number, hidden: boolean) {
  return run((db, book) => svc.setCategoryHidden(db, book, Number(id), !!hidden));
}

export async function setPeriodStartDayAction(day: number) {
  return run((db, book) => svc.setPeriodStartDay(db, book, Number(day)));
}

/* ───────────── สมาชิก (เฉพาะผู้ดูแล — ตรวจซ้ำใน members.ts) ───────────── */

export async function createInviteAction() {
  return run((db, _book, v) => members.createInvite(db, v.memberId));
}

export async function revokeInviteAction(id: number) {
  return run((db, _book, v) => members.revokeInvite(db, v.memberId, Number(id)));
}

export async function deactivateMemberAction(memberId: string) {
  return run((db, _book, v) => members.deactivateMember(db, v.memberId, String(memberId)));
}

export async function reactivateMemberAction(memberId: string) {
  return run((db, _book, v) => members.reactivateMember(db, v.memberId, String(memberId)));
}

export async function signOutAction() {
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}

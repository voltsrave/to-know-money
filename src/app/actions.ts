"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireOwner, getAuth } from "@/server/auth";
import { getDb } from "@/server/db";
import * as svc from "@/server/services";
import { parseBahtInput } from "@/core/money";
import type { Direction } from "@/core/quick-entry";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: (db: svc.Db) => Promise<T>): Promise<ActionResult<T>> {
  await requireOwner();
  try {
    const data = await fn(await getDb());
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
  return run((db) =>
    svc.quickAdd(db, {
      text: String(input.text ?? "").slice(0, 2000),
      date: input.date,
      defaultDirection: isDirection(input.direction) ? input.direction : "expense",
      source: "web",
    }),
  );
}

export async function changeCategoryAction(entryId: number, categoryId: number) {
  return run((db) => svc.updateEntry(db, Number(entryId), { categoryId: Number(categoryId) }));
}

export async function trashAction(ids: number[]) {
  return run((db) => svc.trashEntries(db, ids.map(Number)));
}

export async function restoreAction(ids: number[]) {
  return run((db) => svc.restoreEntries(db, ids.map(Number)));
}

export async function updateEntryAction(id: number, form: FormData) {
  const amount = parseBahtInput(String(form.get("amount") ?? ""));
  if (amount === null) return { ok: false, error: "จำนวนเงินไม่ถูกต้อง" } as const;
  const direction = form.get("direction");
  const res = await run((db) =>
    svc.updateEntry(db, Number(id), {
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
  return run((db) => svc.createCategory(db, isDirection(direction) ? direction : "expense", String(name)));
}

export async function renameCategoryAction(id: number, name: string) {
  return run((db) => svc.renameCategory(db, Number(id), String(name)));
}

export async function setCategoryHiddenAction(id: number, hidden: boolean) {
  return run((db) => svc.setCategoryHidden(db, Number(id), !!hidden));
}

export async function setPeriodStartDayAction(day: number) {
  return run((db) => svc.setPeriodStartDay(db, Number(day)));
}

export async function signOutAction() {
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}

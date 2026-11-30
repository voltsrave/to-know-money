import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { passkey } from "@better-auth/passkey";
import { count, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, getEnv } from "./db";
import { hashPassword, verifyPassword } from "./password";
import * as schema from "./schema";
import { UserError } from "./services";
import { consumeInvite, getOrCreateBook, markInviteUsedBy } from "./members";

/** ชื่อ header ที่หน้าสมัครด้วยลิงก์เชิญส่งโทเค็นมา */
export const INVITE_HEADER = "x-invite-token";

/** มีสมาชิกแล้วหรือยัง — ถ้ายังไม่มี คนแรกที่สมัครจะเป็นผู้ดูแล (ADR 0004) */
export async function hasMembers(): Promise<boolean> {
  await connection(); // อ่านฐานข้อมูลตอนเปิดหน้าเสมอ ไม่ prerender ตอน build
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(schema.user);
  return Number(n) > 0;
}

async function createAuth() {
  const env = await getEnv();
  const db = await getDb();
  const baseURL = env.BETTER_AUTH_URL;
  if (!baseURL || !env.BETTER_AUTH_SECRET) {
    throw new Error("ยังไม่ได้ตั้งค่า BETTER_AUTH_URL และ BETTER_AUTH_SECRET ใน Cloudflare (ดู README ขั้นที่ 3)");
  }
  return betterAuth({
    appName: "To Know Money",
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    user: {
      additionalFields: {
        // input: false = ผู้สมัครตั้งค่าเองไม่ได้
        role: { type: "string", input: false, defaultValue: "member", required: false },
        deactivatedAt: { type: "number", input: false, required: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      password: { hash: hashPassword, verify: verifyPassword },
    },
    session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 },
    databaseHooks: {
      user: {
        create: {
          // คนแรก = ผู้ดูแล ; คนต่อไปต้องมีลิงก์เชิญที่ยังใช้ได้
          before: async (u, ctx) => {
            const [{ n }] = await db.select({ n: count() }).from(schema.user);
            if (Number(n) === 0) return { data: { ...u, role: "admin", deactivatedAt: null } };
            const token = ctx?.headers?.get(INVITE_HEADER) ?? "";
            if (!token) throw new APIError("FORBIDDEN", { message: "สมัครได้เฉพาะผู้ที่มีลิงก์เชิญ" });
            try {
              await consumeInvite(db, token);
            } catch (e) {
              throw new APIError("FORBIDDEN", { message: e instanceof UserError ? e.message : "ลิงก์เชิญใช้ไม่ได้" });
            }
            return { data: { ...u, role: "member", deactivatedAt: null } };
          },
          after: async (u, ctx) => {
            await getOrCreateBook(db, u);
            const token = ctx?.headers?.get(INVITE_HEADER);
            if (token) await markInviteUsedBy(db, token, u.id);
          },
        },
      },
      session: {
        create: {
          // สมาชิกที่ปิดบัญชีแล้วเข้าระบบไม่ได้ ไม่ว่าจะด้วยรหัสผ่านหรือ Passkey
          before: async (s) => {
            const [m] = await db
              .select({ deactivatedAt: schema.user.deactivatedAt })
              .from(schema.user)
              .where(eq(schema.user.id, s.userId));
            if (!m || m.deactivatedAt) throw new APIError("FORBIDDEN", { message: "บัญชีนี้ถูกปิดแล้ว" });
          },
        },
      },
    },
    plugins: [
      passkey({ rpID: new URL(baseURL).hostname, rpName: "To Know Money", origin: new URL(baseURL).origin }),
      nextCookies(),
    ],
  });
}

export const getAuth = cache(createAuth);

export const getSession = cache(async () => {
  const h = await headers(); // อ่าน header ก่อน → หน้านี้เป็น dynamic ไม่ถูก prerender ตอน build
  const auth = await getAuth();
  return auth.api.getSession({ headers: h });
});

export type Viewer = {
  memberId: string;
  name: string;
  email: string;
  isAdmin: boolean;
  bookId: number;
  bookName: string;
};

/** สมาชิกที่เข้าอยู่และสมุดของเขา ; null ถ้ายังไม่เข้าระบบหรือบัญชีถูกปิด */
export const currentViewer = cache(async (): Promise<Viewer | null> => {
  const s = await getSession();
  if (!s) return null;
  const db = await getDb();
  const [m] = await db.select().from(schema.user).where(eq(schema.user.id, s.user.id));
  if (!m || m.deactivatedAt) return null;
  const book = await getOrCreateBook(db, m);
  return {
    memberId: m.id,
    name: m.name,
    email: m.email,
    isAdmin: m.role === "admin",
    bookId: book.id,
    bookName: book.name,
  };
});

/** ต้องเป็นสมาชิกที่ยังไม่ปิดบัญชี — ทุกหน้าอ่านเขียนด้วย bookId ที่ได้จากตรงนี้เท่านั้น */
export async function requireMember(): Promise<Viewer> {
  const viewer = await currentViewer();
  if (viewer) return viewer;
  if (await getSession()) redirect("/login?closed=1");
  redirect((await hasMembers()) ? "/login" : "/setup");
}

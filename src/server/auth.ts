import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { passkey } from "@better-auth/passkey";
import { count } from "drizzle-orm";
import { headers } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, getEnv } from "./db";
import { hashPassword, verifyPassword } from "./password";
import * as schema from "./schema";
import { ensureCategories } from "./services";

/** มีเจ้าของแล้วหรือยัง — แอปนี้ใช้คนเดียว (ADR 0001) */
export async function hasOwner(): Promise<boolean> {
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
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      password: { hash: hashPassword, verify: verifyPassword },
    },
    session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 },
    databaseHooks: {
      user: {
        create: {
          // บัญชีแรกที่สมัครเป็นเจ้าของ หลังจากนั้นปิดรับสมัคร
          before: async () => {
            if (await hasOwner()) throw new APIError("FORBIDDEN", { message: "แอปนี้มีเจ้าของแล้ว ปิดรับสมัคร" });
          },
          after: async () => {
            await ensureCategories(db);
          },
        },
      },
    },
    plugins: [passkey({ rpID: new URL(baseURL).hostname, rpName: "To Know Money", origin: new URL(baseURL).origin }), nextCookies()],
  });
}

export type Auth = Awaited<ReturnType<typeof createAuth>>;

export const getAuth = cache(createAuth);

export const getSession = cache(async () => {
  // อ่าน headers ก่อน เพื่อให้ทุกหน้าที่ต้องล็อกอินเป็นหน้า dynamic ไม่ถูก prerender ตอน build
  const h = await headers();
  const auth = await getAuth();
  return auth.api.getSession({ headers: h });
});

/** ใช้ในหน้าและ server action ที่ต้องเป็นเจ้าของ */
export async function requireOwner() {
  const session = await getSession();
  if (!session) redirect((await hasOwner()) ? "/login" : "/setup");
  return session;
}

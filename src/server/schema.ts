import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/* ───────────── ตารางของ better-auth ───────────── */

const ts = (name: string) => integer(name, { mode: "timestamp_ms" });

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at").notNull(),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: ts("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at").notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

export const passkey = sqliteTable(
  "passkey",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull(),
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: integer("backed_up", { mode: "boolean" }).notNull(),
    transports: text("transports"),
    createdAt: ts("created_at"),
    aaguid: text("aaguid"),
  },
  (t) => [index("passkey_user_idx").on(t.userId), index("passkey_cred_idx").on(t.credentialID)],
);

/* ───────────── ตารางของแอป (ใช้คนเดียว จึงไม่มี userId — ดู ADR 0001) ───────────── */

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  direction: text("direction", { enum: ["income", "expense"] }).notNull(),
  name: text("name").notNull(),
  hidden: integer("hidden", { mode: "boolean" }).notNull().default(false),
  /** หมวด "อื่น ๆ" ของทิศทางนั้น — ซ่อนไม่ได้ */
  isOther: integer("is_other", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const entries = sqliteTable(
  "entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    direction: text("direction", { enum: ["income", "expense"] }).notNull(),
    /** สตางค์ เป็นค่าบวกเสมอ */
    amount: integer("amount").notNull(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    note: text("note"),
    /** YYYY-MM-DD ตามปฏิทินไทย */
    entryDate: text("entry_date").notNull(),
    source: text("source", { enum: ["web", "line", "claude"] }).notNull().default("web"),
    createdAt: integer("created_at").notNull().default(sql`(unixepoch() * 1000)`),
    /** ถังขยะ: มีค่า = ถูกลบ (เวลาเป็นมิลลิวินาที) */
    deletedAt: integer("deleted_at"),
  },
  (t) => [index("entries_date_idx").on(t.entryDate), index("entries_deleted_idx").on(t.deletedAt)],
);

/** คำจำหมวด: คำในรายละเอียด → หมวด */
export const categoryHints = sqliteTable("category_hints", {
  keyword: text("keyword").primaryKey(),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
  learned: integer("learned", { mode: "boolean" }).notNull().default(false),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Category = typeof categories.$inferSelect;
export type Entry = typeof entries.$inferSelect;

import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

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
  /** ผู้ดูแล (admin) หรือ สมาชิก (member) — ดู ADR 0004 */
  role: text("role", { enum: ["admin", "member"] }).notNull().default("member"),
  /** ปิดบัญชีเมื่อ (ms) — ลบถาวรหลัง 30 วัน */
  deactivatedAt: integer("deactivated_at"),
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

/* ───────────── ตารางของแอป — ข้อมูลทุกอย่างผูกกับสมุด (ADR 0004) ───────────── */

export const books = sqliteTable(
  "books",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: integer("created_at").notNull().default(sql`(unixepoch() * 1000)`),
  },
  (t) => [index("books_owner_idx").on(t.ownerId)],
);

export const categories = sqliteTable(
  "categories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    direction: text("direction", { enum: ["income", "expense"] }).notNull(),
    name: text("name").notNull(),
    hidden: integer("hidden", { mode: "boolean" }).notNull().default(false),
    /** หมวด "อื่น ๆ" ของทิศทางนั้น — ซ่อนไม่ได้ */
    isOther: integer("is_other", { mode: "boolean" }).notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("categories_book_idx").on(t.bookId)],
);

export const entries = sqliteTable(
  "entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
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
  (t) => [
    index("entries_date_idx").on(t.entryDate),
    index("entries_deleted_idx").on(t.deletedAt),
    index("entries_book_date_idx").on(t.bookId, t.entryDate),
  ],
);

/** คำจำหมวด: คำในรายละเอียด → หมวด (แยกต่อสมุด) */
export const categoryHints = sqliteTable(
  "category_hints",
  {
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    learned: integer("learned", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.bookId, t.keyword] })],
);

export const settings = sqliteTable(
  "settings",
  {
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: text("value").notNull(),
  },
  (t) => [primaryKey({ columns: [t.bookId, t.key] })],
);

/** ลิงก์เชิญ: ใช้ได้ครั้งเดียว อายุ 7 วัน เก็บแค่ hash ของโทเค็น */
export const invites = sqliteTable("invites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tokenHash: text("token_hash").notNull().unique(),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  usedAt: integer("used_at"),
  usedBy: text("used_by").references(() => user.id, { onDelete: "set null" }),
});

export type Book = typeof books.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Entry = typeof entries.$inferSelect;
export type Member = typeof user.$inferSelect;

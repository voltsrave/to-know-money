import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
import type { Db } from "./services";

export async function getEnv(): Promise<CloudflareEnv> {
  return (await getCloudflareContext({ async: true })).env as CloudflareEnv;
}

export async function getDb(): Promise<Db> {
  const env = await getEnv();
  return drizzle(env.DB, { schema }) as unknown as Db;
}

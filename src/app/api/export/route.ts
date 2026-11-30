import { getSession } from "@/server/auth";
import { getDb } from "@/server/db";
import { exportCsv } from "@/server/services";
import { isIsoDate } from "@/core/dates";

export async function GET(req: Request) {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const csv = await exportCsv(await getDb(), {
    from: isIsoDate(from) ? from : undefined,
    to: isIsoDate(to) ? to : undefined,
  });
  const name = `to-know-money${from ? `_${from}` : ""}${to ? `_${to}` : ""}.csv`;
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "no-store",
    },
  });
}

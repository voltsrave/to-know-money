import { requireMember } from "@/server/auth";
import { getDb } from "@/server/db";
import { listTrash } from "@/server/services";
import { formatThaiShort } from "@/core/dates";
import { formatBahtFixed } from "@/core/money";
import { RestoreButton } from "./restore-button";

export default async function TrashPage() {
  const { bookId } = await requireMember();
  const items = await listTrash(await getDb(), bookId);
  return (
    <>
      <h1 className="text-xl font-bold">ถังขยะ</h1>
      <p className="text-sm text-muted-foreground">รายการที่ลบจะอยู่ที่นี่ 30 วัน แล้วถูกลบถาวร ไม่นับในสรุป</p>
      {items.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">ถังขยะว่าง</p>}
      <ul className="flex flex-col gap-2">
        {items.map((e) => (
          <li key={e.id} className="flex items-center gap-3 rounded-xl bg-card px-3.5 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px]">{e.note ?? "(ไม่มีรายละเอียด)"}</p>
              <p className="text-xs text-muted-foreground">
                {formatThaiShort(e.entryDate)} · {e.categoryName} · ลบถาวรใน {e.purgeInDays} วัน
              </p>
            </div>
            <span className="num text-sm">{formatBahtFixed(e.amount)}</span>
            <RestoreButton id={e.id} />
          </li>
        ))}
      </ul>
    </>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { restoreAction, trashAction, updateEntryAction } from "@/app/actions";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { SourceBadge } from "@/components/ui/card";
import type { CategoryOption } from "@/components/entry-row";
import type { EntryView } from "@/server/services";

export function EditEntryForm({ entry, categories }: { entry: EntryView; categories: CategoryOption[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [direction, setDirection] = useState(entry.direction);
  const [error, setError] = useState("");
  const options = categories.filter((c) => c.direction === direction && (!c.hidden || c.id === entry.categoryId));
  const categoryDefault = options.some((c) => c.id === entry.categoryId) ? entry.categoryId : "";

  function save(form: FormData) {
    start(async () => {
      const res = await updateEntryAction(entry.id, form);
      if (!res.ok) return setError(res.error);
      toast({ message: "บันทึกแล้ว" });
      router.back();
    });
  }

  function remove() {
    start(async () => {
      const res = await trashAction([entry.id]);
      if (!res.ok) return setError(res.error);
      toast({
        message: "ย้ายไปถังขยะแล้ว",
        actionLabel: "เลิกทำ",
        onAction: () => void restoreAction([entry.id]),
      });
      router.back();
    });
  }

  return (
    <form action={save} className="flex flex-col gap-3 rounded-xl bg-card p-4">
      {entry.source !== "web" && (
        <div>
          <SourceBadge source={entry.source} />
        </div>
      )}
      <fieldset className="flex gap-2">
        <legend className="sr-only">ทิศทาง</legend>
        {(["expense", "income"] as const).map((d) => (
          <label
            key={d}
            className={`flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border text-[15px] ${
              direction === d ? "border-foreground bg-primary font-semibold text-primary-foreground" : "border-border"
            }`}
          >
            <input
              type="radio"
              name="direction"
              value={d}
              checked={direction === d}
              onChange={() => setDirection(d)}
              className="sr-only"
            />
            {d === "expense" ? "รายจ่าย" : "รายรับ"}
          </label>
        ))}
      </fieldset>
      <Label htmlFor="amount">จำนวนเงิน (บาท)</Label>
      <Input id="amount" name="amount" inputMode="decimal" defaultValue={(entry.amount / 100).toString()} required className="num" />
      <Label htmlFor="note">รายละเอียด</Label>
      <Input id="note" name="note" defaultValue={entry.note ?? ""} />
      <Label htmlFor="categoryId">หมวด</Label>
      <Select id="categoryId" name="categoryId" defaultValue={categoryDefault} key={direction}>
        {categoryDefault === "" && <option value="">ให้ระบบเลือกให้</option>}
        {options.map((c) => (
          <option key={c.id} value={c.id} disabled={c.hidden}>
            {c.name}
            {c.hidden ? " (ซ่อน)" : ""}
          </option>
        ))}
      </Select>
      <Label htmlFor="entryDate">วันที่</Label>
      <Input id="entryDate" name="entryDate" type="date" defaultValue={entry.entryDate} required />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="danger" onClick={remove} disabled={pending}>
          <Trash2 className="size-4" aria-hidden /> ลบ
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()} className="ml-auto">
          ยกเลิก
        </Button>
        <Button type="submit" disabled={pending}>
          บันทึก
        </Button>
      </div>
    </form>
  );
}

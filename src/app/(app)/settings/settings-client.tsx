"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff, Fingerprint, Plus } from "lucide-react";
import {
  createCategoryAction,
  renameCategoryAction,
  setCategoryHiddenAction,
  setPeriodStartDayAction,
} from "@/app/actions";
import { authClient } from "@/lib/auth-client";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import type { Category } from "@/server/schema";

function useAction() {
  const [pending, start] = useTransition();
  const toast = useToast();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okMessage?: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) toast({ message: res.error ?? "ไม่สำเร็จ", tone: "error" });
      else if (okMessage) toast({ message: okMessage });
    });
  return { pending, run };
}

function CategoryItem({ c }: { c: Category }) {
  const [name, setName] = useState(c.name);
  const { pending, run } = useAction();
  const changed = name.trim() !== c.name;
  return (
    <li className="flex items-center gap-2">
      <label className="sr-only" htmlFor={`cat-${c.id}`}>
        ชื่อหมวด
      </label>
      <Input
        id={`cat-${c.id}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={c.hidden ? "text-muted-foreground line-through" : ""}
      />
      {changed ? (
        <Button size="sm" disabled={pending} onClick={() => run(() => renameCategoryAction(c.id, name), "เปลี่ยนชื่อแล้ว")}>
          บันทึก
        </Button>
      ) : c.isOther ? (
        <span className="w-11 shrink-0" />
      ) : (
        <Button
          size="icon"
          variant="ghost"
          disabled={pending}
          aria-label={c.hidden ? `แสดงหมวด ${c.name}` : `ซ่อนหมวด ${c.name}`}
          onClick={() => run(() => setCategoryHiddenAction(c.id, !c.hidden))}
        >
          {c.hidden ? <EyeOff className="size-5 text-muted-foreground" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </Button>
      )}
    </li>
  );
}

export function CategoryManager({ categories }: { categories: Category[] }) {
  const { pending, run } = useAction();
  const [direction, setDirection] = useState<"expense" | "income">("expense");
  const [newName, setNewName] = useState("");
  const list = categories.filter((c) => c.direction === direction);
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" className="flex rounded-full border border-border p-0.5 text-sm">
        {(["expense", "income"] as const).map((d) => (
          <button
            key={d}
            role="tab"
            type="button"
            aria-selected={direction === d}
            onClick={() => setDirection(d)}
            className={`min-h-9 flex-1 cursor-pointer rounded-full ${direction === d ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground"}`}
          >
            {d === "expense" ? "หมวดรายจ่าย" : "หมวดรายรับ"}
          </button>
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {list.map((c) => (
          <CategoryItem key={`${c.id}-${c.name}-${c.hidden}`} c={c} />
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          run(async () => {
            const res = await createCategoryAction(direction, newName);
            if (res.ok) setNewName("");
            return res;
          }, "เพิ่มหมวดแล้ว");
        }}
      >
        <label htmlFor="new-cat" className="sr-only">
          หมวดใหม่
        </label>
        <Input id="new-cat" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="เพิ่มหมวดใหม่" />
        <Button type="submit" size="icon" disabled={pending} aria-label="เพิ่มหมวด">
          <Plus className="size-5" aria-hidden />
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        หมวดลบไม่ได้ แต่ซ่อนได้ (รูปตา) รายการเก่ายังนับในสรุปเหมือนเดิม หมวด “อื่น ๆ” ซ่อนไม่ได้
      </p>
    </div>
  );
}

export function PeriodStartDay({ value }: { value: number }) {
  const { pending, run } = useAction();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="start-day" className="text-sm text-muted-foreground">
        วันเริ่มรอบ (เช่น เงินเดือนออกวันที่ 25 ให้ตั้งเป็น 25)
      </label>
      <Select
        id="start-day"
        defaultValue={value}
        disabled={pending}
        onChange={(e) => run(() => setPeriodStartDayAction(Number(e.target.value)), "เปลี่ยนวันเริ่มรอบแล้ว")}
      >
        {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>
            วันที่ {d}
            {d === 1 ? " (เดือนปฏิทิน)" : ""}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function PasskeyManager() {
  const toast = useToast();
  // รายการอัปเดตเองหลังเพิ่มหรือลบ Passkey
  const { data: keys } = authClient.useListPasskeys();
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    const res = await authClient.passkey.addPasskey({ name: navigator.platform || "อุปกรณ์ใหม่" });
    setBusy(false);
    if (res?.error) toast({ message: "เพิ่ม Passkey ไม่สำเร็จ", tone: "error" });
    else {
      toast({ message: "เพิ่ม Passkey แล้ว" });
    }
  }

  async function remove(id: string) {
    const res = await authClient.passkey.deletePasskey({ id });
    if (res.error) toast({ message: "ลบ Passkey ไม่สำเร็จ", tone: "error" });
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">Passkey ({keys?.length ?? "…"})</p>
      {keys?.map((k) => (
        <div key={k.id} className="flex items-center gap-2 text-sm">
          <Fingerprint className="size-4 text-muted-foreground" aria-hidden />
          <span className="flex-1 truncate">{k.name || "Passkey"}</span>
          <Button size="sm" variant="ghost" onClick={() => remove(k.id)}>
            ลบ
          </Button>
        </div>
      ))}
      <Button variant="outline" onClick={add} disabled={busy}>
        <Fingerprint className="size-4" aria-hidden /> เพิ่ม Passkey ของเครื่องนี้
      </Button>
    </div>
  );
}

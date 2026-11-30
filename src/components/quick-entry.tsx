"use client";

import { useRef, useState, useTransition } from "react";
import { quickAddAction, trashAction } from "@/app/actions";
import { useToast } from "@/components/toast";
import { cn } from "@/lib/utils";
import type { Direction } from "@/core/quick-entry";

export function QuickEntry({ today, date }: { today: string; date: string }) {
  const [text, setText] = useState("");
  const [direction, setDirection] = useState<Direction>("expense");
  const [pending, start] = useTransition();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return input.current?.focus();
    start(async () => {
      const res = await quickAddAction({ text, date, direction });
      if (!res.ok) return toast({ message: res.error, tone: "error" });
      setText("");
      const ids = res.data.created.map((c) => c.id);
      const skipped = res.data.leftover ? ` · ไม่ได้จด “${res.data.leftover}” เพราะไม่มีจำนวนเงิน` : "";
      toast({
        message: `บันทึก ${ids.length} รายการ${skipped}`,
        actionLabel: "เลิกทำ",
        onAction: () => start(async () => void (await trashAction(ids))),
      });
      input.current?.focus();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <label htmlFor="quick" className="sr-only">
          จดด่วน
        </label>
        <input
          id="quick"
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={direction === "income" ? "เงินเดือน 28,000" : "ข้าวมันไก่ 60 กาแฟ 55"}
          autoComplete="off"
          enterKeyHint="done"
          className="h-[52px] min-w-0 flex-1 rounded-xl border-[1.5px] border-foreground bg-card px-4 text-[17px] font-medium placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-[52px] cursor-pointer rounded-xl bg-primary px-[18px] text-base font-semibold text-primary-foreground disabled:opacity-60"
        >
          {pending ? "…" : "จด"}
        </button>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <div role="radiogroup" aria-label="ทิศทางตั้งต้น" className="flex rounded-full border border-border bg-card p-0.5">
          {(["expense", "income"] as const).map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={direction === d}
              onClick={() => setDirection(d)}
              className={cn(
                "min-h-8 cursor-pointer rounded-full px-3",
                direction === d ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground",
              )}
            >
              {d === "expense" ? "จ่าย" : "รับ"}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-muted-foreground">
          {date === today ? "จดลงวันนี้" : "จดลงวันที่เลือก"} · พิมพ์ “เมื่อวาน” ได้
        </span>
      </div>
    </form>
  );
}

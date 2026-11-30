"use client";

import { useState, useTransition } from "react";
import { Copy, Link2, UserX, UserCheck, X } from "lucide-react";
import {
  createInviteAction,
  deactivateMemberAction,
  reactivateMemberAction,
  revokeInviteAction,
} from "@/app/actions";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { formatThaiShort, todayInBangkok, type IsoDate } from "@/core/dates";
import type { MemberView } from "@/server/members";

type PendingInvite = { id: number; createdAt: number; expiresAt: number };

const bangkokDate = (ms: number) => todayInBangkok(new Date(ms)) as IsoDate;

export function MemberManager({
  me,
  members,
  invites,
}: {
  me: string;
  members: MemberView[];
  invites: PendingInvite[];
}) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const [link, setLink] = useState<string | null>(null);

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, okMessage?: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) toast({ message: res.error ?? "ไม่สำเร็จ", tone: "error" });
      else if (okMessage) toast({ message: okMessage });
    });

  function newInvite() {
    start(async () => {
      const res = await createInviteAction();
      if (!res.ok) return toast({ message: res.error, tone: "error" });
      setLink(`${window.location.origin}/invite/${res.data.token}`);
    });
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast({ message: "คัดลอกลิงก์แล้ว" });
    } catch {
      toast({ message: "คัดลอกไม่ได้ กดค้างที่ลิงก์เพื่อคัดลอกเอง", tone: "error" });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className={`truncate text-[15px] ${m.deactivatedAt ? "text-muted-foreground line-through" : ""}`}>
                {m.name}
                {m.role === "admin" && <span className="ml-1.5 text-xs text-muted-foreground">ผู้ดูแล</span>}
                {m.id === me && <span className="ml-1.5 text-xs text-muted-foreground">(คุณ)</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">{m.email}</p>
              {m.deleteInDays !== null && (
                <p className="text-xs text-danger">ปิดบัญชีแล้ว · ลบถาวรใน {m.deleteInDays} วัน</p>
              )}
            </div>
            {m.role !== "admin" &&
              (m.deactivatedAt ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => act(() => reactivateMemberAction(m.id), `เปิดบัญชี ${m.name} แล้ว`)}
                >
                  <UserCheck className="size-4" aria-hidden /> เปิดคืน
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => {
                    if (confirm(`ปิดบัญชี ${m.name}? เขาจะเข้าไม่ได้ทันที และสมุดของเขาจะถูกลบถาวรใน 30 วัน (เปิดคืนได้ก่อนครบ)`))
                      act(() => deactivateMemberAction(m.id), `ปิดบัญชี ${m.name} แล้ว`);
                  }}
                >
                  <UserX className="size-4" aria-hidden /> ปิดบัญชี
                </Button>
              ))}
          </li>
        ))}
      </ul>

      {link ? (
        <div className="flex flex-col gap-2 rounded-xl bg-muted p-3">
          <p className="text-sm">ส่งลิงก์นี้ให้คนที่จะเชิญ ใช้ได้ครั้งเดียว ภายใน 7 วัน ลิงก์จะแสดงแค่ครั้งนี้</p>
          <code className="break-all rounded-lg bg-card px-2 py-1.5 text-xs">{link}</code>
          <div className="flex gap-2">
            <Button size="sm" onClick={copy} className="flex-1">
              <Copy className="size-4" aria-hidden /> คัดลอก
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setLink(null)}>
              ปิด
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" onClick={newInvite} disabled={pending}>
          <Link2 className="size-4" aria-hidden /> สร้างลิงก์เชิญ
        </Button>
      )}

      {invites.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-muted-foreground">ลิงก์เชิญที่ยังไม่มีคนใช้</p>
          <ul className="flex flex-col gap-1">
            {invites.map((i) => (
              <li key={i.id} className="flex items-center justify-between text-sm">
                <span>
                  สร้าง {formatThaiShort(bangkokDate(i.createdAt))} · หมดอายุ {formatThaiShort(bangkokDate(i.expiresAt))}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="ยกเลิกลิงก์เชิญนี้"
                  disabled={pending}
                  onClick={() => act(() => revokeInviteAction(i.id), "ยกเลิกลิงก์แล้ว")}
                >
                  <X className="size-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        สมาชิกแต่ละคนมีสมุดของตัวเอง ผู้ดูแลก็มองไม่เห็นรายการในสมุดของคนอื่น
      </p>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, LogIn, UserPlus } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {children}
    </p>
  );
}

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function withPasskey() {
    setBusy(true);
    setError("");
    const res = await authClient.signIn.passkey();
    setBusy(false);
    if (res?.error) setError("เข้าด้วย Passkey ไม่สำเร็จ ลองอีกครั้ง หรือใช้อีเมลและรหัสผ่าน");
    else router.replace("/");
  }

  async function withPassword(form: FormData) {
    setBusy(true);
    setError("");
    const res = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
      rememberMe: true,
    });
    setBusy(false);
    if (res.error) setError("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    else router.replace("/");
  }

  return (
    <div className="flex flex-col gap-6">
      <Button size="lg" onClick={withPasskey} disabled={busy}>
        <Fingerprint className="size-5" aria-hidden /> เข้าด้วย Passkey
      </Button>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> หรือใช้รหัสผ่าน <span className="h-px flex-1 bg-border" />
      </div>
      <form action={withPassword} className="flex flex-col gap-3">
        <Label htmlFor="email">อีเมล</Label>
        <Input id="email" name="email" type="email" autoComplete="username webauthn" required />
        <Label htmlFor="password">รหัสผ่าน</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" variant="outline" disabled={busy}>
          <LogIn className="size-4" aria-hidden /> เข้าสู่ระบบ
        </Button>
      </form>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function SetupForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"account" | "passkey">("account");

  async function signUp(form: FormData) {
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm"))) return setError("รหัสผ่านสองช่องไม่ตรงกัน");
    setBusy(true);
    setError("");
    const res = await authClient.signUp.email({
      name: String(form.get("name")) || "เจ้าของ",
      email: String(form.get("email")),
      password,
    });
    setBusy(false);
    if (res.error) setError(res.error.message || "สมัครไม่สำเร็จ");
    else setStep("passkey");
  }

  async function addPasskey() {
    setBusy(true);
    setError("");
    const res = await authClient.passkey.addPasskey({ name: "เครื่องนี้" });
    setBusy(false);
    if (res?.error) setError("เพิ่ม Passkey ไม่สำเร็จ ข้ามไปก่อนแล้วเพิ่มทีหลังในหน้าตั้งค่าได้");
    else router.replace("/");
  }

  if (step === "passkey") {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-[15px]">
          สมัครเรียบร้อย ✓ เพิ่ม <b>Passkey</b> ไว้เข้าครั้งหน้าด้วย Face ID หรือลายนิ้วมือได้เลย ไม่ต้องพิมพ์รหัสผ่าน
        </p>
        <Button size="lg" onClick={addPasskey} disabled={busy}>
          <Fingerprint className="size-5" aria-hidden /> เพิ่ม Passkey
        </Button>
        <Button variant="ghost" onClick={() => router.replace("/")}>
          ข้ามไปก่อน
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }

  return (
    <form action={signUp} className="flex flex-col gap-3">
      <Label htmlFor="name">ชื่อเรียก</Label>
      <Input id="name" name="name" autoComplete="nickname" placeholder="เช่น โวลต์" />
      <Label htmlFor="email">อีเมล</Label>
      <Input id="email" name="email" type="email" autoComplete="username" required />
      <Label htmlFor="password">รหัสผ่าน (อย่างน้อย 10 ตัว)</Label>
      <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      <Label htmlFor="confirm">ยืนยันรหัสผ่าน</Label>
      <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      <Button type="submit" size="lg" className="mt-2" disabled={busy}>
        <UserPlus className="size-5" aria-hidden /> สร้างบัญชีเจ้าของ
      </Button>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

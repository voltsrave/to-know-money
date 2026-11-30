import { requireMember } from "@/server/auth";
import { BottomNav } from "@/components/bottom-nav";
import { ToastProvider } from "@/components/toast";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireMember();
  return (
    <ToastProvider>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-[18px] pb-28 pt-5">{children}</main>
      <BottomNav />
    </ToastProvider>
  );
}

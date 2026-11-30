export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5 py-10">
      <div>
        <p className="text-xs tracking-[0.08em] text-muted-foreground">สมุดรายรับรายจ่าย</p>
        <h1 className="text-2xl font-bold">To Know Money</h1>
      </div>
      {children}
    </main>
  );
}

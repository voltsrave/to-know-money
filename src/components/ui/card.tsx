import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-xl bg-card p-4", className)} {...props} />;
}

/** การ์ดแบบใบเสร็จ: มุมเกือบเหลี่ยม เงาเหมือนกระดาษ */
export function Receipt({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-[4px] bg-card px-[18px] pb-3.5 pt-[18px] shadow-receipt", className)} {...props} />;
}

export function DashedRule() {
  return <div className="border-t-[1.5px] border-dashed border-rule" />;
}

export function SourceBadge({ source }: { source: "web" | "line" | "claude" }) {
  if (source === "web") return null;
  return (
    <span className="shrink-0 rounded border border-source-border px-1.5 text-[11px] font-medium text-source">
      {source === "line" ? "จาก LINE" : "จาก Claude"}
    </span>
  );
}

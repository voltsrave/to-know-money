"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "วันนี้" },
  { href: "/summary", label: "สรุป" },
  { href: "/entries", label: "รายการ" },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div className="mx-auto grid max-w-md grid-cols-3 gap-2 px-[18px] py-2.5">
        {items.map((it) => {
          const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center justify-center rounded-[10px] text-sm",
                active ? "bg-primary font-semibold text-primary-foreground" : "text-foreground hover:bg-muted",
              )}
            >
              {it.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

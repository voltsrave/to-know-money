"use client";

import { useTransition } from "react";
import { restoreAction } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function RestoreButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => void (await restoreAction([id])))}>
      กู้คืน
    </Button>
  );
}

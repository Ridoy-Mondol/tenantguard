"use client";

import type { ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import { AppShell } from "@/features/tenantguard/app-shell";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      <AppShell>{children}</AppShell>
      <Toaster position="bottom-right" />
    </>
  );
}

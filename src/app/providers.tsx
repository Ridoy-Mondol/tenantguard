"use client";

import type { ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import { AppShell } from "@/features/tenantguard/app-shell";
import { DemoProvider } from "@/features/tenantguard/demo-store";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <DemoProvider>
      <AppShell>{children}</AppShell>
      <Toaster position="bottom-right" />
    </DemoProvider>
  );
}

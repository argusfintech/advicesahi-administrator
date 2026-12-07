"use client";

import { RequireRole } from "@/components/RequireAdmin";

/** Gate for the BD section: only an active BD sees it; admins go to /dashboard. */
export function RequireBd({ children }: { children: React.ReactNode }) {
  return <RequireRole role="bd">{children}</RequireRole>;
}

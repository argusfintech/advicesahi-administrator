"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { clearRole, getRole } from "@/lib/api";

// Sends signed-out visitors to /login and asks the server which kind of staff
// the session belongs to. Admins see the page; BDs (migration 0100) are sent
// to their own section; anyone else is signed out. admin-api still refuses
// every data call from non-admins, so this is not the only boundary.
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  return <RequireRole role="admin">{children}</RequireRole>;
}

export function RequireRole({ role, children }: { role: "admin" | "bd"; children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.replace("/login"); return; }
      const r = await getRole();
      if (r === role) { setReady(true); return; }
      if (r === "bd") { router.replace("/bd"); return; }
      if (r === "admin") { router.replace("/dashboard"); return; }
      clearRole();
      await supabase.auth.signOut();
      router.replace("/login");
    });
  }, [router, role]);

  if (!ready) return <p className="muted">Loading…</p>;
  return <>{children}</>;
}

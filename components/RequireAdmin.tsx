"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { callAdmin } from "@/lib/api";

// Sends signed-out visitors to /login, and asks admin-api (whoami) whether the
// session belongs to an admin; anything else is signed out. admin-api still
// refuses every data call from non-admins, so this is not the only boundary.
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) { router.replace("/login"); return; }
      callAdmin({ action: "whoami" })
        .then(() => setReady(true))
        .catch(async () => { await supabase.auth.signOut(); router.replace("/login"); });
    });
  }, [router]);

  if (!ready) return <p className="muted">Loading…</p>;
  return <>{children}</>;
}

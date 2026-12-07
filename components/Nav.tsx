"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { clearRole, getRole } from "@/lib/api";

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<"admin" | "bd" | null>(null);

  useEffect(() => {
    const refresh = (signedIn: boolean) => {
      if (!signedIn) { clearRole(); setRole(null); return; }
      getRole().then(setRole);
    };
    supabase.auth.getSession().then(({ data }) => refresh(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((e, session) => {
      if (e === "SIGNED_IN" || e === "SIGNED_OUT") refresh(!!session);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (pathname === "/login" || !role) return null;

  const signOut = async () => {
    clearRole();
    await supabase.auth.signOut();
    router.replace("/login");
  };

  return (
    <nav className="nav">
      {role === "admin" ? (
        <>
          <strong>AdviceSahi Administrator</strong>
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/advisors">Advisors</Link>
          <Link href="/irdai">IRDAI approvals</Link>
          <Link href="/clients">Clients</Link>
          <Link href="/reports">Reports</Link>
          <Link href="/incidents">Incidents</Link>
          <Link href="/bd-team">BD team</Link>
        </>
      ) : (
        <>
          <strong>AdviceSahi BD</strong>
          <Link href="/bd">Cockpit</Link>
          <Link href="/bd/leads">Leads</Link>
          <Link href="/bd/advisors">Advisors</Link>
          <Link href="/bd/tickets">Tickets</Link>
        </>
      )}
      <button onClick={signOut}>Sign out</button>
    </nav>
  );
}

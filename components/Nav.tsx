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
  const [open, setOpen] = useState(false);

  // Close the phone menu whenever the page changes.
  useEffect(() => { setOpen(false); }, [pathname]);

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

  const links = role === "admin"
    ? [["/dashboard", "Dashboard"], ["/advisors", "Advisors"], ["/irdai", "IRDAI approvals"], ["/clients", "Clients"],
       ["/reports", "Reports"], ["/incidents", "Incidents"], ["/bd-team", "BD team"]]
    : [["/bd", "Cockpit"], ["/bd/leads", "Leads"], ["/bd/field", "Field"], ["/bd/advisors", "Advisors"], ["/bd/tickets", "Tickets"]];
  const isActive = (href: string) =>
    href === "/bd" ? pathname === "/bd" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className={`nav${open ? " open" : ""}`}>
      <div className="nav-bar">
        <strong>{role === "admin" ? "AdviceSahi Administrator" : "AdviceSahi BD"}</strong>
        <button className="nav-toggle" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}
          onClick={() => setOpen(!open)}>
          {open ? "✕" : "☰"}
        </button>
      </div>
      <div className="nav-links">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className={isActive(href) ? "active" : ""}>{label}</Link>
        ))}
        <button onClick={signOut}>Sign out</button>
      </div>
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/bd/field", "Today"], ["/bd/field/pipeline", "Branch pipeline"], ["/bd/field/standup", "Standup"],
  ["/bd/field/meetings", "My meetings"], ["/bd/field/team", "Team & coverage"],
];

/** Sub-navigation for the BD field ops section. */
export function FieldTabs() {
  const path = usePathname();
  return (
    <div className="actions" style={{ marginTop: 0, marginBottom: 16 }}>
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} className={`btn ${path === href ? "" : "secondary"}`}>{label}</Link>
      ))}
    </div>
  );
}

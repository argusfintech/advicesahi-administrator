"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { callBd, fmtDate } from "@/lib/api";

type Row = {
  id: string; display_name: string; phone: string | null; city: string | null; state: string | null; category: string;
  irdai_status: string; listing_status: string; profile_completeness: number | null; joined_at: string;
  plan: string | null; plan_status: string | null; trial_ends_at: string | null;
};

const IRDAI_TONE: Record<string, string> = { approved: "good", pending: "warn", rejected: "bad", none: "" };
const PLAN_TONE: Record<string, string> = { active: "good", trialing: "good", past_due: "warn", cancelled: "bad" };

export default function BdAdvisorsPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { callBd<{ advisors: Row[] }>({ action: "advisors_list" }).then((r) => setRows(r.advisors)).catch((e) => setError(e.message)); }, []);

  return (
    <RequireBd>
      <h1>Advisors you brought in</h1>
      <p className="muted">Advisors who signed up in the app with the same mobile number as one of your leads, after you added the lead.</p>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <p className="muted">Loading…</p>}
      {rows && rows.length === 0 && <p className="card muted">None yet. When a lead signs up in the app with the number you saved, they&apos;ll appear here.</p>}
      {rows && rows.length > 0 && (
        <table>
          <thead><tr><th>Name</th><th>City</th><th>Category</th><th>IRDAI</th><th>Plan</th><th>Listing</th><th>Profile</th><th>Joined</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td><Link href={`/bd/advisors/${a.id}`}>{a.display_name}</Link></td>
                <td>{a.city ?? "—"}</td>
                <td>{a.category.replace(/_/g, " ")}</td>
                <td><span className={`tag ${IRDAI_TONE[a.irdai_status] ?? ""}`}>{a.irdai_status}</span></td>
                <td>{a.plan ? <><span className={`tag ${PLAN_TONE[a.plan_status ?? ""] ?? ""}`}>{a.plan} · {(a.plan_status ?? "").replace(/_/g, " ")}</span>{a.plan_status === "trialing" && a.trial_ends_at && <div className="muted">ends {fmtDate(a.trial_ends_at)}</div>}</> : <span className="muted">No plan</span>}</td>
                <td><span className={`tag ${a.listing_status === "live" ? "good" : ""}`}>{a.listing_status}</span></td>
                <td>{a.profile_completeness != null ? `${Math.round(Number(a.profile_completeness) * 100)}%` : "—"}</td>
                <td>{fmtDate(a.joined_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </RequireBd>
  );
}

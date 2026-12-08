"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { RequireAdmin } from "@/components/RequireAdmin";
import { BdFieldSection } from "@/components/BdFieldSection";
import { callAdmin, fmtDate } from "@/lib/api";
import { ACTIVITY_LABEL, STATUS_LABEL, STATUS_ORDER, fmtPhone, sourceLabel, statusTone } from "@/lib/bd";

type Lead = {
  id: string; full_name: string; phone: string; email: string | null; source: string; territory: string | null; notes: string | null;
  stage: string; status: string; dnd_flagged: boolean; linked_advisor_id: string | null; linked_at: string | null;
  last_activity_at: string | null; created_at: string; activity_count: number; last_activity_type: string | null;
};
type Detail = {
  member: { user_id: string; full_name: string; phone: string; active: boolean; daily_target: number; created_at: string };
  target: { target: number; paid: number; paid_all_time: number; on_trial: number; days_left: number; days_total: number; expected_by_now: number; start: string; end: string } | null;
  counts: Record<string, number>; activities_total: number; activities_7d: number; open_tickets: number; leads: Lead[];
};

// Admin view of one BD: profile, target, and every lead with its status.
export default function BdMemberPage() {
  const { bdId } = useParams<{ bdId: string }>();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => { callAdmin<Detail>({ action: "bd_member_detail", bd_user_id: bdId }).then(setD).catch((e) => setError(e.message)); }, [bdId]);

  const rows = useMemo(() => {
    if (!d) return [];
    const q = search.trim().toLowerCase(), digits = q.replace(/\D/g, "");
    return d.leads.filter((l) => (!status || l.status === status) &&
      (!q || l.full_name.toLowerCase().includes(q) || (l.email ?? "").toLowerCase().includes(q) || (digits.length >= 4 && l.phone.includes(digits))));
  }, [d, status, search]);

  const won = d ? (d.counts.signed_up ?? 0) + (d.counts.on_trial ?? 0) + (d.counts.subscribed ?? 0) : 0;

  return (
    <RequireAdmin>
      <p><Link href="/bd-team">← BD team</Link></p>
      {error && <p className="error">{error}</p>}
      {!d && !error && <p className="muted">Loading…</p>}
      {d && (
        <>
          <div className="split" style={{ alignItems: "center" }}>
            <h1 style={{ margin: 0 }}>{d.member.full_name} {!d.member.active && <span className="tag bad">inactive</span>}</h1>
            <span className="muted">{fmtPhone(d.member.phone)} · BD since {fmtDate(d.member.created_at)}</span>
          </div>

          <div className="grid grid-3" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="stat-label">Paid advisors (target)</div>
              <div className="stat-value">{d.target ? `${d.target.paid} / ${d.target.target}` : "—"}</div>
              {d.target && <div className="muted" style={{ marginTop: 6 }}>
                <span className={`tag ${d.target.paid >= d.target.expected_by_now ? "good" : "warn"}`}>{d.target.paid >= d.target.expected_by_now ? "On pace" : `${d.target.expected_by_now} expected by now`}</span>
                {" "}{fmtDate(d.target.start)} – {fmtDate(d.target.end)} · {d.target.days_left} days left · {d.target.on_trial} on trial
              </div>}
            </div>
            <div className="card"><div className="stat-label">Leads</div><div className="stat-value">{d.leads.length}</div>
              <div className="muted" style={{ marginTop: 6 }}>{won} signed up · {d.counts.lost ?? 0} lost</div></div>
            <div className="card"><div className="stat-label">Activity</div><div className="stat-value">{d.activities_7d}</div>
              <div className="muted" style={{ marginTop: 6 }}>last 7 days · {d.activities_total} all time · target {d.member.daily_target}/day{d.open_tickets ? ` · ${d.open_tickets} open tickets` : ""}</div></div>
          </div>

          <h2>Leads</h2>
          <div className="actions" style={{ marginBottom: 12 }}>
            <button className={`btn ${status ? "secondary" : ""}`} onClick={() => setStatus("")}>All ({d.leads.length})</button>
            {STATUS_ORDER.filter((s) => d.counts[s]).map((s) => (
              <button key={s} className={`btn ${status === s ? "" : "secondary"}`} onClick={() => setStatus(s)}>{STATUS_LABEL[s]} ({d.counts[s]})</button>
            ))}
          </div>
          <input placeholder="Search by name, email or phone…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 12 }} />
          {rows.length === 0 && <p className="card muted">{d.leads.length === 0 ? "This BD hasn't added any leads yet." : "No leads match."}</p>}
          {rows.length > 0 && (
            <table>
              <thead><tr><th>Lead</th><th>Phone</th><th>Source</th><th>Territory</th><th>Status</th><th>Activities</th><th>Last activity</th><th>Added</th></tr></thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id}>
                    <td><Link href={`/bd-team/lead/${l.id}`}>{l.full_name}</Link>{l.dnd_flagged && <> <span className="tag bad">DND</span></>}</td>
                    <td>{fmtPhone(l.phone)}</td>
                    <td>{sourceLabel(l.source)}</td>
                    <td>{l.territory ?? "—"}</td>
                    <td><span className={`tag ${statusTone(l.status)}`}>{STATUS_LABEL[l.status] ?? l.status}</span></td>
                    <td>{l.activity_count}{l.last_activity_type && <div className="muted">{ACTIVITY_LABEL[l.last_activity_type] ?? l.last_activity_type}</div>}</td>
                    <td>{fmtDate(l.last_activity_at)}</td>
                    <td>{fmtDate(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <BdFieldSection bdUserId={d.member.user_id} />
        </>
      )}
    </RequireAdmin>
  );
}

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { RequireAdmin } from "@/components/RequireAdmin";
import { callAdmin, fmtDate, fmtDateTime } from "@/lib/api";
import { ACTIVITY_LABEL, STATUS_LABEL, fmtPhone, sourceLabel, statusTone } from "@/lib/bd";

type Lead = {
  id: string; bd_user_id: string; full_name: string; phone: string; email: string | null; source: string; territory: string | null;
  notes: string | null; stage: string; status: string; dnd_flagged: boolean; linked_advisor_id: string | null; linked_at: string | null;
  last_activity_at: string | null; created_at: string;
};
type Activity = { id: string; type: string; notes: string | null; outcome: string | null; objection_category: string | null; duration_seconds: number | null; created_at: string };
type Ticket = { id: string; category: string; description: string; status: string; resolution_notes: string | null; created_at: string; updated_at: string };
type Detail = {
  lead: Lead; bd: { user_id: string; full_name: string } | null; activities: Activity[]; tickets: Ticket[];
  advisor: { id: string; display_name: string; city: string | null; created_at: string; first_paid_at: string | null } | null;
};

const STEPS: { key: string; label: string }[] = [
  { key: "new", label: "Lead added" }, { key: "contacted", label: "Contacted" }, { key: "demo_booked", label: "Demo booked" },
  { key: "demo_done", label: "Demo done" }, { key: "in_conversation", label: "In conversation" },
  { key: "signed_up", label: "Signed up" }, { key: "paid", label: "Paid" },
];

/** When each pipeline step was first reached, from the lead's own history. */
function stepDates(d: Detail): Record<string, string> {
  const at: Record<string, string> = { new: d.lead.created_at };
  const reach = (k: string, t: string) => { if (!at[k] || t < at[k]) at[k] = t; };
  for (const a of d.activities) {
    if (["cold_call", "follow_up", "whatsapp_sent"].includes(a.type)) reach("contacted", a.created_at);
    if (a.type === "demo_booked") reach("demo_booked", a.created_at);
    if (a.type === "demo_done") reach("demo_done", a.created_at);
    if (a.type === "status_change" && a.outcome) {
      const to = a.outcome.split("→").pop()?.trim();
      if (to && to !== "lost") reach(to, a.created_at);
    }
  }
  if (d.lead.linked_at) reach("signed_up", d.lead.linked_at);
  if (d.advisor?.first_paid_at) reach("paid", d.advisor.first_paid_at);
  return at;
}

// Admin view of one BD lead: the whole pipeline, every activity with its notes,
// and any tickets raised about it.
export default function BdLeadAdminPage() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { callAdmin<Detail>({ action: "bd_lead_detail", lead_id: id }).then(setD).catch((e) => setError(e.message)); }, [id]);

  const dates = useMemo(() => (d ? stepDates(d) : {}), [d]);
  const lost = d?.lead.stage === "lost" && !d.lead.linked_advisor_id;
  const lostAt = d?.activities.filter((a) => a.type === "lost" || (a.type === "status_change" && a.outcome?.endsWith("lost"))).pop()?.created_at;

  return (
    <RequireAdmin>
      <p>{d?.bd ? <Link href={`/bd-team/${d.bd.user_id}`}>← {d.bd.full_name}</Link> : <Link href="/bd-team">← BD team</Link>}</p>
      {error && <p className="error">{error}</p>}
      {!d && !error && <p className="muted">Loading…</p>}
      {d && (
        <>
          <div className="split" style={{ alignItems: "center" }}>
            <h1 style={{ margin: 0 }}>{d.lead.full_name} {d.lead.dnd_flagged && <span className="tag bad">DND</span>}</h1>
            <span className={`tag ${statusTone(d.lead.status)}`} style={{ fontSize: 14 }}>{STATUS_LABEL[d.lead.status] ?? d.lead.status}</span>
          </div>
          <p className="muted">BD: {d.bd?.full_name ?? "—"} · added {fmtDate(d.lead.created_at)}</p>

          <h2>Pipeline</h2>
          <div className="card" style={{ overflowX: "auto" }}>
            <div style={{ display: "flex", gap: 0, minWidth: 700 }}>
              {STEPS.map((s, i) => {
                const reached = !!dates[s.key];
                return (
                  <div key={s.key} style={{ flex: 1, textAlign: "center", position: "relative" }}>
                    {i > 0 && <div style={{ position: "absolute", top: 11, right: "50%", width: "100%", height: 2, background: reached ? "var(--good)" : "var(--line)" }} />}
                    <div style={{
                      position: "relative", margin: "0 auto", width: 24, height: 24, borderRadius: "50%",
                      background: reached ? "var(--good)" : "#fff", border: `2px solid ${reached ? "var(--good)" : "var(--line)"}`,
                      color: "#fff", fontSize: 13, lineHeight: "20px", fontWeight: 700,
                    }}>{reached ? "✓" : ""}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6, color: reached ? "var(--ink)" : "var(--muted)" }}>{s.label}</div>
                    <div className="muted" style={{ fontSize: 12 }}>{reached ? fmtDate(dates[s.key]) : "—"}</div>
                  </div>
                );
              })}
            </div>
            {lost && <p className="error" style={{ marginBottom: 0 }}>Marked lost{lostAt ? ` on ${fmtDate(lostAt)}` : ""}.</p>}
          </div>

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="panel-title">Lead details</div>
              <div className="row"><span className="muted">Phone</span><span>{fmtPhone(d.lead.phone)}</span></div>
              <div className="row"><span className="muted">Email</span><span>{d.lead.email ?? "—"}</span></div>
              <div className="row"><span className="muted">Source</span><span>{sourceLabel(d.lead.source)}</span></div>
              <div className="row"><span className="muted">Territory</span><span>{d.lead.territory ?? "—"}</span></div>
              <div className="row"><span className="muted">Last activity</span><span>{fmtDate(d.lead.last_activity_at)}</span></div>
              <div className="row"><span className="muted">Activities logged</span><span>{d.activities.length}</span></div>
            </div>
            <div className="card">
              <div className="panel-title">Lead notes</div>
              {d.lead.notes ? <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{d.lead.notes}</p> : <p className="muted">No notes on the lead.</p>}
              {d.advisor && (
                <>
                  <div className="panel-title" style={{ marginTop: 16 }}>Became an advisor</div>
                  <div className="row"><span className="muted">Advisor</span><Link href={`/advisors/${d.advisor.id}`}>{d.advisor.display_name}</Link></div>
                  <div className="row"><span className="muted">Signed up</span><span>{fmtDate(d.lead.linked_at)}</span></div>
                  <div className="row"><span className="muted">First payment</span><span>{d.advisor.first_paid_at ? fmtDate(d.advisor.first_paid_at) : "Not yet"}</span></div>
                </>
              )}
            </div>
          </div>

          <h2>Activity and notes ({d.activities.length})</h2>
          <div className="card">
            {d.activities.length === 0 && <p className="muted">No activity logged yet.</p>}
            {d.activities.map((a) => (
              <div key={a.id} className="row" style={{ alignItems: "flex-start", gap: 16 }}>
                <span>
                  <strong>{ACTIVITY_LABEL[a.type] ?? a.type}</strong>
                  {a.outcome && <> · {a.type === "status_change"
                    ? a.outcome.split("→").map((x) => STATUS_LABEL[x.trim()] ?? x.trim()).join(" → ")
                    : a.outcome.replace(/_/g, " ")}</>}
                  {a.objection_category && <> · {a.objection_category}</>}
                  {a.duration_seconds ? <> · {Math.round(a.duration_seconds / 60)} min</> : null}
                  {a.notes && <><br /><span style={{ whiteSpace: "pre-wrap" }}>{a.notes}</span></>}
                </span>
                <span className="muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(a.created_at)}</span>
              </div>
            ))}
          </div>

          {d.tickets.length > 0 && (
            <>
              <h2>Tickets ({d.tickets.length})</h2>
              <div className="card">
                {d.tickets.map((t) => (
                  <div key={t.id} className="row" style={{ alignItems: "flex-start" }}>
                    <span><strong>{t.category}</strong> · {t.description}{t.resolution_notes && <><br /><span className="muted">Resolution: {t.resolution_notes}</span></>}</span>
                    <span style={{ textAlign: "right" }}><span className={`tag ${t.status === "resolved" ? "good" : "warn"}`}>{t.status}</span><div className="muted">{fmtDate(t.created_at)}</div></span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </RequireAdmin>
  );
}

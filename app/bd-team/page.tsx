"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RequireAdmin } from "@/components/RequireAdmin";
import { callAdmin, fmtDate } from "@/lib/api";
import { STATUS_LABEL, fmtPhone, sourceLabel } from "@/lib/bd";

type Member = {
  user_id: string; full_name: string; phone: string; active: boolean; daily_target: number; created_at: string;
  leads: number; by_stage: Record<string, number>; signed_up: number; activities_7d: number; open_tickets: number;
  target: { target: number; paid: number; on_trial: number; days_left: number; expected_by_now: number } | null;
  field: { week_done: number; today_done: number; backlog: number; weekly_target: number } | null;
};
type Lead = {
  id: string; bd_user_id: string; full_name: string; phone: string; email: string | null; source: string; territory: string | null;
  stage: string; dnd_flagged: boolean; linked_advisor_id: string | null; last_activity_at: string | null; created_at: string;
};
type Ticket = { id: string; bd_user_id: string; lead_name: string | null; category: string; description: string; status: string; resolution_notes: string | null; created_at: string; updated_at: string };

// Admin oversight of the BD leads system (migration 0100). BDs themselves use
// /bd; this page is admin-only (admin-api refuses BDs).
export default function BdTeamPage() {
  const [team, setTeam] = useState<Member[] | null>(null);
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [bdFilter, setBdFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const loadTeam = useCallback(() => {
    callAdmin<{ team: Member[] }>({ action: "bd_team" }).then((r) => setTeam(r.team)).catch((e) => setError(e.message));
    callAdmin<{ tickets: Ticket[] }>({ action: "bd_tickets_list" }).then((r) => setTickets(r.tickets)).catch((e) => setError(e.message));
  }, []);
  const loadLeads = useCallback(() => {
    callAdmin<{ leads: Lead[] }>({ action: "bd_leads_all", bd_user_id: bdFilter || undefined }).then((r) => setLeads(r.leads)).catch((e) => setError(e.message));
  }, [bdFilter]);
  useEffect(() => { loadTeam(); }, [loadTeam]);
  useEffect(() => { loadLeads(); }, [loadLeads]);

  const name = (id: string) => team?.find((m) => m.user_id === id)?.full_name ?? "—";

  const toggleDnd = async (l: Lead) => {
    const reason = window.prompt(`${l.dnd_flagged ? "Clear" : "Set"} the DND flag on ${l.full_name}. Reason (5+ characters):`);
    if (!reason || reason.trim().length < 5) return;
    setBusy(true); setError(null);
    try { await callAdmin({ action: "bd_lead_set_dnd", lead_id: l.id, dnd_flagged: !l.dnd_flagged, reason: reason.trim() }); loadLeads(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const resolve = async (t: Ticket) => {
    const n = (notes[t.id] ?? "").trim();
    if (n.length < 5) { setError("Write a resolution note of at least 5 characters."); return; }
    setBusy(true); setError(null);
    try { await callAdmin({ action: "bd_ticket_resolve", ticket_id: t.id, resolution_notes: n }); loadTeam(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const open = (tickets ?? []).filter((t) => t.status === "open");
  const closed = (tickets ?? []).filter((t) => t.status !== "open");

  return (
    <RequireAdmin>
      <div className="split" style={{ alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>BD team</h1>
        <Link className="btn secondary" href="/bd-team/field">Field ops overview</Link>
      </div>
      {error && <p className="error">{error}</p>}
      {!team && !error && <p className="muted">Loading…</p>}
      {team && team.length === 0 && <p className="card muted">No BDs yet. BD accounts are added by phone number on the server.</p>}
      {team && team.length > 0 && (
        <table>
          <thead><tr><th>BD</th><th>Phone</th><th>Leads</th><th>In pipeline</th><th>Signed up</th><th>Paid / target</th><th>Field meetings (week)</th><th>Activity (7 days)</th><th>Open tickets</th><th>Since</th></tr></thead>
          <tbody>
            {team.map((m) => (
              <tr key={m.user_id}>
                <td><Link href={`/bd-team/${m.user_id}`}>{m.full_name}</Link> {!m.active && <span className="tag bad">inactive</span>}</td>
                <td>{fmtPhone(m.phone)}</td>
                <td>{m.leads}</td>
                <td className="muted">{Object.entries(m.by_stage).map(([s, n]) => `${STATUS_LABEL[s] ?? s} ${n}`).join(" · ") || "—"}</td>
                <td>{m.signed_up}</td>
                <td>{m.target ? <>
                  <span className={`tag ${m.target.paid >= m.target.expected_by_now ? "good" : "warn"}`}>{m.target.paid} / {m.target.target}</span>
                  <div className="muted">{m.target.on_trial} on trial · {m.target.days_left}d left</div>
                </> : "—"}</td>
                <td>{m.field ? <>{m.field.week_done} / {m.field.weekly_target}{m.field.backlog > 0 && <div><span className="tag warn">{m.field.backlog} behind</span></div>}</> : "—"}</td>
                <td>{m.activities_7d}</td>
                <td>{m.open_tickets ? <span className="tag warn">{m.open_tickets}</span> : 0}</td>
                <td>{fmtDate(m.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Open tickets ({open.length})</h2>
      {tickets && open.length === 0 && <p className="card muted">No open tickets.</p>}
      {open.map((t) => (
        <div key={t.id} className="card" style={{ marginBottom: 12 }}>
          <div className="split">
            <span><strong>{t.category}</strong> · {name(t.bd_user_id)}{t.lead_name ? ` · lead: ${t.lead_name}` : ""}</span>
            <span className="muted">{fmtDate(t.created_at)}</span>
          </div>
          <p>{t.description}</p>
          <textarea rows={2} placeholder="Resolution note (5+ characters)" value={notes[t.id] ?? ""} onChange={(e) => setNotes({ ...notes, [t.id]: e.target.value })} />
          <div className="actions"><button className="btn" disabled={busy} onClick={() => resolve(t)}>Mark resolved</button></div>
        </div>
      ))}

      <h2>Closed tickets ({closed.length})</h2>
      {tickets && closed.length === 0 && <p className="card muted">No closed tickets.</p>}
      {closed.map((t) => (
        <div key={t.id} className="card" style={{ marginBottom: 12 }}>
          <div className="split">
            <span><strong>{t.category}</strong> · {name(t.bd_user_id)}{t.lead_name ? ` · lead: ${t.lead_name}` : ""} <span className="tag good">resolved</span></span>
            <span className="muted">raised {fmtDate(t.created_at)} · closed {fmtDate(t.updated_at)}</span>
          </div>
          <p>{t.description}</p>
          {t.resolution_notes && <p className="muted"><strong>Resolution:</strong> {t.resolution_notes}</p>}
        </div>
      ))}

      <div className="split" style={{ alignItems: "center", marginTop: 24 }}>
        <h2 style={{ margin: 0 }}>All BD leads</h2>
        <select value={bdFilter} onChange={(e) => setBdFilter(e.target.value)} style={{ maxWidth: 260 }}>
          <option value="">All BDs</option>
          {(team ?? []).map((m) => <option key={m.user_id} value={m.user_id}>{m.full_name}</option>)}
        </select>
      </div>
      {leads && leads.length === 0 && <p className="card muted" style={{ marginTop: 12 }}>No leads.</p>}
      {leads && leads.length > 0 && (
        <table style={{ marginTop: 12 }}>
          <thead><tr><th>Lead</th><th>Phone</th><th>BD</th><th>Source</th><th>Stage</th><th>Last activity</th><th>DND</th></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td><Link href={`/bd-team/lead/${l.id}`}>{l.full_name}</Link></td>
                <td>{fmtPhone(l.phone)}</td>
                <td><Link href={`/bd-team/${l.bd_user_id}`}>{name(l.bd_user_id)}</Link></td>
                <td>{sourceLabel(l.source)}</td>
                <td>{l.linked_advisor_id ? <span className="tag good">Signed up</span> : <span className="tag">{STATUS_LABEL[l.stage] ?? l.stage}</span>}</td>
                <td>{fmtDate(l.last_activity_at)}</td>
                <td><button className={`btn ${l.dnd_flagged ? "danger" : "secondary"}`} style={{ padding: "4px 10px" }} disabled={busy} onClick={() => toggleDnd(l)}>{l.dnd_flagged ? "DND on" : "Off"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </RequireAdmin>
  );
}

"use client";

import { useEffect, useState } from "react";
import { ProofLink } from "@/components/ProofLink";
import { callAdmin, fmtDate, fmtDateTime } from "@/lib/api";
import { AM_Q, FO_STAGES, FO_STAGE_LABEL, FO_STAGE_TONE, PM_Q, branchLabel, type Pace } from "@/lib/field";
import { fmtPhone } from "@/lib/bd";

type Meeting = { id: string; meeting_date: string; mode: string; manager_name: string | null; manager_phone: string | null; outcome: string; stage_advanced_to: string | null; geo_verdict: string; geo_reason: string | null; notes: string | null; created_at: string; branch: { company: string; branch: string; city: string } | null };
type BLead = { id: string; manager_name: string | null; manager_phone: string | null; manager_email: string | null; stage: string; users_onboarded: number; notes: string | null; updated_at: string; branch: { company: string; branch: string; city: string; region: string } | null };
type Standup = { standup_date: string; period: string; q1: string | null; q2: string | null; q3: string | null; q4: string | null };
type Field = { pace: Pace; meetings: Meeting[]; branch_leads: BLead[]; standups: Standup[] };

/** Admin view of one BD's field work: pace, branch pipeline, every meeting with proof, last 14 days of standups. */
export function BdFieldSection({ bdUserId }: { bdUserId: string }) {
  const [d, setD] = useState<Field | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { callAdmin<Field>({ action: "fo_bd_field", bd_user_id: bdUserId }).then(setD).catch((e) => setError(e.message)); }, [bdUserId]);
  if (error) return <p className="error">{error}</p>;
  if (!d) return <p className="muted">Loading field ops…</p>;
  const p = d.pace;
  return (
    <>
      <h2>Field ops</h2>
      <div className="card">
        <div className="row"><span className="muted">Meetings today</span><span>{p.today_done} / {p.today_target}</span></div>
        <div className="row"><span className="muted">This week</span><span>{p.week_done} / {p.weekly_target} {p.backlog > 0 ? <span className="tag warn">{p.backlog} behind</span> : <span className="tag good">on pace</span>}</span></div>
        <div className="row"><span className="muted">Branch pipeline</span><span>{FO_STAGES.map((s) => <span key={s} className={`tag ${FO_STAGE_TONE[s]}`} style={{ marginLeft: 4 }}>{FO_STAGE_LABEL[s]} {d.branch_leads.filter((l) => l.stage === s).length}</span>)}</span></div>
      </div>

      {d.branch_leads.length > 0 && (
        <>
          <h2>Branches ({d.branch_leads.length})</h2>
          <table>
            <thead><tr><th>Branch</th><th>Manager</th><th>Stage</th><th>Agents onboarded</th><th>Notes</th><th>Updated</th></tr></thead>
            <tbody>
              {d.branch_leads.map((l) => (
                <tr key={l.id}>
                  <td>{branchLabel(l.branch)}<div className="muted">{l.branch?.region}</div></td>
                  <td>{l.manager_name ?? "—"}<div className="muted">{fmtPhone(l.manager_phone)}{l.manager_email ? ` · ${l.manager_email}` : ""}</div></td>
                  <td><span className={`tag ${FO_STAGE_TONE[l.stage]}`}>{FO_STAGE_LABEL[l.stage]}</span></td>
                  <td>{l.users_onboarded}</td>
                  <td style={{ whiteSpace: "normal", maxWidth: 260 }}>{l.notes ?? "—"}</td>
                  <td>{fmtDate(l.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2>Meetings ({d.meetings.length})</h2>
      {d.meetings.length === 0 && <p className="card muted">No field meetings logged yet.</p>}
      {d.meetings.length > 0 && (
        <table>
          <thead><tr><th>When</th><th>Branch</th><th>Type</th><th>Manager</th><th>Outcome / notes</th><th>Location</th><th>Proof</th></tr></thead>
          <tbody>
            {d.meetings.map((m) => (
              <tr key={m.id}>
                <td>{fmtDateTime(m.created_at)}</td>
                <td>{branchLabel(m.branch)}</td>
                <td>{m.mode === "physical" ? "In person" : "Online"}</td>
                <td>{m.manager_name ?? "—"}<div className="muted">{fmtPhone(m.manager_phone)}</div></td>
                <td style={{ whiteSpace: "normal", maxWidth: 260 }}>{m.outcome}{m.stage_advanced_to ? ` → ${FO_STAGE_LABEL[m.stage_advanced_to]}` : ""}{m.notes && <div className="muted">{m.notes}</div>}</td>
                <td><span className={`tag ${m.geo_verdict === "verified" ? "good" : "warn"}`}>{m.geo_verdict === "verified" ? "Verified" : "Flagged"}</span><div className="muted" style={{ whiteSpace: "normal", maxWidth: 200 }}>{m.geo_reason}</div></td>
                <td><ProofLink meetingId={m.id} as="admin" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Standups (last 14 days)</h2>
      {d.standups.length === 0 && <p className="card muted">No standups filed.</p>}
      {d.standups.map((s) => (
        <div key={`${s.standup_date}-${s.period}`} className="card" style={{ marginBottom: 10 }}>
          <div className="panel-title">{fmtDate(s.standup_date)} · {s.period === "am" ? "Morning standup" : "Evening reflection"}</div>
          {(s.period === "am" ? AM_Q : PM_Q).map((q, i) => {
            const a = [s.q1, s.q2, s.q3, s.q4][i];
            return a ? <div key={i} className="row" style={{ alignItems: "flex-start", gap: 16 }}><span className="muted" style={{ flex: 1 }}>{q}</span><span style={{ flex: 1, whiteSpace: "pre-wrap" }}>{a}</span></div> : null;
          })}
        </div>
      ))}
    </>
  );
}

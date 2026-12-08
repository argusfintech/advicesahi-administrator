"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RequireAdmin } from "@/components/RequireAdmin";
import { ProofLink } from "@/components/ProofLink";
import { callAdmin, fmtDateTime } from "@/lib/api";
import { FO_STAGE_LABEL, branchLabel, type Pace } from "@/lib/field";

type Row = { user_id: string; full_name: string; active: boolean; pace: Pace; pipeline: Record<string, number>; users_onboarded: number; standup_am: boolean; standup_pm: boolean };
type Meeting = { id: string; bd_user_id: string; bd_name: string; mode: string; manager_name: string | null; outcome: string; stage_advanced_to: string | null; geo_verdict: string; geo_reason: string | null; created_at: string; branch: { company: string; branch: string; city: string } | null };

// Admin field ops overview (migration 0102): every BD's meeting pace, branch
// pipeline and today's standups, plus the latest meetings with proof photos.
export default function FieldOverview() {
  const [d, setD] = useState<{ today: string; team: Row[]; recent: Meeting[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { callAdmin<{ today: string; team: Row[]; recent: Meeting[] }>({ action: "fo_overview" }).then(setD).catch((e) => setError(e.message)); }, []);
  return (
    <RequireAdmin>
      <p><Link href="/bd-team">← BD team</Link></p>
      <h1>Field ops</h1>
      {error && <p className="error">{error}</p>}
      {!d && !error && <p className="muted">Loading…</p>}
      {d && (
        <>
          <table>
            <thead><tr><th>BD</th><th>Today</th><th>This week</th><th>Behind pace</th><th>Appointment fixed</th><th>Demo completed</th><th>Onboarded</th><th>Agents onboarded</th><th>Standups today</th></tr></thead>
            <tbody>
              {d.team.map((t) => (
                <tr key={t.user_id}>
                  <td><Link href={`/bd-team/${t.user_id}`}>{t.full_name}</Link>{!t.active && <> <span className="tag bad">inactive</span></>}</td>
                  <td>{t.pace.today_done} / {t.pace.today_target}</td>
                  <td>{t.pace.week_done} / {t.pace.weekly_target}</td>
                  <td>{t.pace.backlog > 0 ? <span className="tag warn">{t.pace.backlog}</span> : <span className="tag good">0</span>}</td>
                  <td>{t.pipeline.appointment_fixed}</td><td>{t.pipeline.demo_completed}</td><td>{t.pipeline.onboarded}</td><td>{t.users_onboarded}</td>
                  <td><span className={`tag ${t.standup_am ? "good" : "warn"}`}>AM</span> <span className={`tag ${t.standup_pm ? "good" : "warn"}`}>PM</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>Latest meetings</h2>
          {d.recent.length === 0 && <p className="card muted">No field meetings logged yet.</p>}
          {d.recent.length > 0 && (
            <table>
              <thead><tr><th>When</th><th>BD</th><th>Branch</th><th>Type</th><th>Manager / outcome</th><th>Location</th><th>Proof</th></tr></thead>
              <tbody>
                {d.recent.map((m) => (
                  <tr key={m.id}>
                    <td>{fmtDateTime(m.created_at)}</td>
                    <td><Link href={`/bd-team/${m.bd_user_id}`}>{m.bd_name}</Link></td>
                    <td>{branchLabel(m.branch)}</td>
                    <td>{m.mode === "physical" ? "In person" : "Online"}</td>
                    <td>{m.manager_name ?? "—"}<div className="muted">{m.outcome}{m.stage_advanced_to ? ` → ${FO_STAGE_LABEL[m.stage_advanced_to]}` : ""}</div></td>
                    <td><span className={`tag ${m.geo_verdict === "verified" ? "good" : "warn"}`}>{m.geo_verdict === "verified" ? "Verified" : "Flagged"}</span><div className="muted" style={{ whiteSpace: "normal", maxWidth: 220 }}>{m.geo_reason}</div></td>
                    <td><ProofLink meetingId={m.id} as="admin" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </RequireAdmin>
  );
}

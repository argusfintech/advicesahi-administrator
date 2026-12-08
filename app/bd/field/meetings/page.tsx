"use client";

import { useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { FieldTabs } from "@/components/FieldTabs";
import { ProofLink } from "@/components/ProofLink";
import { callBd, fmtDateTime } from "@/lib/api";
import { FO_STAGE_LABEL, branchLabel } from "@/lib/field";

type Meeting = { id: string; meeting_date: string; mode: string; manager_name: string | null; outcome: string; stage_advanced_to: string | null; geo_verdict: string; geo_reason: string | null; notes: string | null; created_at: string; branch: { company: string; branch: string; city: string } | null };

export default function FieldMeetings() {
  const [rows, setRows] = useState<Meeting[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { callBd<{ meetings: Meeting[] }>({ action: "fo_meetings_list" }).then((r) => setRows(r.meetings)).catch((e) => setError(e.message)); }, []);
  return (
    <RequireBd>
      <h1>Field ops</h1>
      <FieldTabs />
      {error && <p className="error">{error}</p>}
      {!rows && !error && <p className="muted">Loading…</p>}
      {rows && rows.length === 0 && <p className="card muted">No meetings logged yet.</p>}
      {rows && rows.length > 0 && <MeetingTable rows={rows} />}
    </RequireBd>
  );
}

function MeetingTable({ rows }: { rows: Meeting[] }) {
  return (
    <table>
      <thead><tr><th>When</th><th>Branch</th><th>Type</th><th>Manager</th><th>Outcome</th><th>Location</th><th>Proof</th></tr></thead>
      <tbody>
        {rows.map((m) => (
          <tr key={m.id}>
            <td>{fmtDateTime(m.created_at)}</td>
            <td>{branchLabel(m.branch)}</td>
            <td>{m.mode === "physical" ? "In person" : "Online"}</td>
            <td>{m.manager_name ?? "—"}</td>
            <td>{m.outcome}{m.stage_advanced_to && <div className="muted">→ {FO_STAGE_LABEL[m.stage_advanced_to]}</div>}{m.notes && <div className="muted" style={{ whiteSpace: "normal", maxWidth: 260 }}>{m.notes}</div>}</td>
            <td><span className={`tag ${m.geo_verdict === "verified" ? "good" : "warn"}`}>{m.geo_verdict === "verified" ? "Verified" : "Flagged"}</span><div className="muted" style={{ whiteSpace: "normal", maxWidth: 220 }}>{m.geo_reason}</div></td>
            <td><ProofLink meetingId={m.id} as="bd" /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

"use client";

import { useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { FieldTabs } from "@/components/FieldTabs";
import { callBd } from "@/lib/api";

type Row = { full_name: string; me: boolean; week_done: number; today_done: number; backlog: number; weekly_target: number; demoed: number; onboarded: number };
type Cov = { region: string; company: string; total: number; contacted: number; demoed: number; onboarded: number };

export default function FieldTeam() {
  const [team, setTeam] = useState<Row[] | null>(null);
  const [cov, setCov] = useState<Cov[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    callBd<{ team: Row[] }>({ action: "fo_team" }).then((r) => setTeam(r.team)).catch((e) => setError(e.message));
    callBd<{ coverage: Cov[] }>({ action: "fo_coverage" }).then((r) => setCov(r.coverage)).catch((e) => setError(e.message));
  }, []);
  const regions = cov ? [...new Set(cov.map((c) => c.region))] : [];
  return (
    <RequireBd>
      <h1>Field ops</h1>
      <FieldTabs />
      {error && <p className="error">{error}</p>}
      <h2>Team board (this week)</h2>
      {!team && !error && <p className="muted">Loading…</p>}
      {team && (
        <table>
          <thead><tr><th>BD</th><th>Today</th><th>This week</th><th>Behind pace</th><th>Branches demoed</th><th>Onboarded</th></tr></thead>
          <tbody>
            {team.map((t) => (
              <tr key={t.full_name} style={t.me ? { background: "#f0f3fa" } : undefined}>
                <td>{t.full_name}{t.me && " (you)"}</td><td>{t.today_done}</td><td>{t.week_done} / {t.weekly_target}</td>
                <td>{t.backlog > 0 ? <span className="tag warn">{t.backlog}</span> : <span className="tag good">0</span>}</td>
                <td>{t.demoed}</td><td>{t.onboarded}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2>Branch coverage (whole team)</h2>
      {cov && regions.map((r) => {
        const rows = cov.filter((c) => c.region === r);
        const sum = (k: keyof Cov) => rows.reduce((a, c) => a + (c[k] as number), 0);
        return (
          <div key={r} style={{ marginBottom: 16 }}>
            <div className="panel-title">{r}: {sum("contacted")} of {sum("total")} branches contacted · {sum("demoed")} demoed · {sum("onboarded")} onboarded</div>
            <table>
              <thead><tr><th>Insurer</th><th>Branches</th><th>Contacted</th><th>Demoed</th><th>Onboarded</th><th>Coverage</th></tr></thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.company}><td>{c.company}</td><td>{c.total}</td><td>{c.contacted}</td><td>{c.demoed}</td><td>{c.onboarded}</td>
                    <td>{Math.round((c.contacted / Math.max(1, c.total)) * 100)}%</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </RequireBd>
  );
}

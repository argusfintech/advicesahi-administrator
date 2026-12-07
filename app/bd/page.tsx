"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { callBd, fmtDate, fmtDateTime } from "@/lib/api";
import { ACTIVITY_LABEL, STATUS_LABEL, STATUS_ORDER, statusTone } from "@/lib/bd";

type Target = {
  target: number; start: string; end: string; days_total: number; days_elapsed: number; days_left: number;
  paid: number; paid_all_time: number; on_trial: number; needed_per_week: number; expected_by_now: number;
};
type Home = {
  me: { full_name: string; daily_target: number };
  target: Target | null;
  funnel: Record<string, number>; total_leads: number;
  today: { activities: number; calls: number; target: number };
  stale: { id: string; full_name: string; status: string; last_activity_at: string | null; created_at: string }[];
  recent: { id: string; lead_id: string; lead_name: string; type: string; notes: string | null; outcome: string | null; created_at: string }[];
  calling_window_open: boolean;
};

export default function BdCockpit() {
  const [d, setD] = useState<Home | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { callBd<Home>({ action: "home" }).then(setD).catch((e) => setError(e.message)); }, []);

  const pct = d && d.today.target > 0 ? Math.min(100, Math.round((d.today.activities / d.today.target) * 100)) : 0;
  const won = d ? (d.funnel.signed_up ?? 0) + (d.funnel.on_trial ?? 0) + (d.funnel.subscribed ?? 0) : 0;

  return (
    <RequireBd>
      {error && <p className="error">{error}</p>}
      {!d && !error && <p className="muted">Loading…</p>}
      {d && (
        <>
          <div className="split" style={{ alignItems: "center", marginBottom: 16 }}>
            <h1 style={{ margin: 0 }}>Hi {d.me.full_name.split(" ")[0]}</h1>
            <div className="actions" style={{ marginTop: 0 }}>
              <Link className="btn" href="/bd/leads?add=1">Add lead</Link>
            </div>
          </div>
          {!d.calling_window_open && (
            <p className="card muted" style={{ marginBottom: 16 }}>Calling hours are 9 AM to 9 PM IST. Calls can't be logged right now.</p>
          )}
          {d.target && <PaidTarget t={d.target} />}

          <div className="grid grid-3">
            <div className="card">
              <div className="stat-label">Today&apos;s activity</div>
              <div className="stat-value">{d.today.activities} / {d.today.target}</div>
              <div style={{ height: 6, background: "var(--line)", borderRadius: 3, marginTop: 8 }}>
                <div style={{ width: `${pct}%`, height: 6, background: pct >= 100 ? "var(--good)" : "var(--navy)", borderRadius: 3 }} />
              </div>
              <div className="muted" style={{ marginTop: 6 }}>{d.today.calls} calls</div>
            </div>
            <div className="card"><div className="stat-label">Leads</div><div className="stat-value">{d.total_leads}</div></div>
            <div className="card"><div className="stat-label">Signed up through you</div><div className="stat-value">{won}</div>
              <div className="muted" style={{ marginTop: 6 }}>{d.funnel.on_trial ?? 0} on trial · {d.funnel.subscribed ?? 0} subscribed</div></div>
          </div>

          <h2>My pipeline</h2>
          <div className="card">
            {STATUS_ORDER.map((s) => (
              <Link key={s} href={`/bd/leads?status=${s}`} className="row" style={{ color: "inherit" }}>
                <span><span className={`tag ${statusTone(s)}`}>{STATUS_LABEL[s]}</span></span>
                <strong>{d.funnel[s] ?? 0}</strong>
              </Link>
            ))}
          </div>

          <div className="grid grid-2" style={{ marginTop: 8 }}>
            <div>
              <h2>Needs a follow-up (no activity for 7+ days)</h2>
              <div className="card">
                {d.stale.length === 0 && <p className="muted">Nothing waiting. Good work.</p>}
                {d.stale.map((l) => (
                  <Link key={l.id} href={`/bd/leads/${l.id}`} className="row" style={{ color: "inherit" }}>
                    <span>{l.full_name} <span className={`tag ${statusTone(l.status)}`}>{STATUS_LABEL[l.status]}</span></span>
                    <span className="muted">{fmtDate(l.last_activity_at ?? l.created_at)}</span>
                  </Link>
                ))}
              </div>
            </div>
            <div>
              <h2>Recent activity</h2>
              <div className="card">
                {d.recent.length === 0 && <p className="muted">No activity yet. Add a lead and log your first call.</p>}
                {d.recent.map((a) => (
                  <Link key={a.id} href={`/bd/leads/${a.lead_id}`} className="row" style={{ color: "inherit" }}>
                    <span><strong>{ACTIVITY_LABEL[a.type] ?? a.type}</strong> · {a.lead_name}{a.outcome ? ` · ${a.outcome}` : ""}</span>
                    <span className="muted">{fmtDateTime(a.created_at)}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </RequireBd>
  );
}

/** 150 paid advisors in 90 days (founder, 2026-12-07). Paid = Razorpay
 *  actually charged their subscription (after the 14-day trial). */
function PaidTarget({ t }: { t: Target }) {
  const pct = Math.min(100, Math.round((t.paid / t.target) * 100));
  const timePct = Math.round((t.days_elapsed / t.days_total) * 100);
  const ahead = t.paid >= t.expected_by_now;
  const done = t.paid >= t.target;
  const over = t.days_left === 0;
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="split" style={{ alignItems: "baseline" }}>
        <div>
          <div className="stat-label">Target: paid advisors in {t.days_total} days</div>
          <div className="stat-value">{t.paid} <span style={{ fontSize: 16, color: "var(--muted)", fontWeight: 500 }}>/ {t.target}</span></div>
        </div>
        <div style={{ textAlign: "right" }}>
          <span className={`tag ${done ? "good" : ahead ? "good" : "warn"}`}>
            {done ? "Target reached" : over ? "Window closed" : ahead ? "On pace" : `Behind pace (${t.expected_by_now} expected by now)`}
          </span>
          <div className="muted" style={{ marginTop: 6 }}>{fmtDate(t.start)} – {fmtDate(t.end)} · {t.days_left} days left</div>
        </div>
      </div>
      <div style={{ position: "relative", height: 10, background: "var(--line)", borderRadius: 5, marginTop: 12 }}>
        <div style={{ width: `${pct}%`, height: 10, background: done || ahead ? "var(--good)" : "var(--navy)", borderRadius: 5 }} />
        <div title="Where you should be today" style={{ position: "absolute", left: `${timePct}%`, top: -3, width: 2, height: 16, background: "var(--ink)" }} />
      </div>
      <div className="muted" style={{ marginTop: 8 }}>
        {!done && !over && <>About <strong>{t.needed_per_week}</strong> paid advisors a week needed from here · </>}
        {t.on_trial} on trial now (they count once their first payment goes through)
      </div>
    </div>
  );
}

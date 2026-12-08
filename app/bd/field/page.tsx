"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { FieldTabs } from "@/components/FieldTabs";
import { GeoCapture, type Capture } from "@/components/GeoCapture";
import { callBd, fmtDateTime } from "@/lib/api";
import { FO_OUTCOMES, FO_STAGES, FO_STAGE_LABEL, FO_STAGE_TONE, branchLabel, type Branch, type Pace } from "@/lib/field";

type Meeting = { id: string; mode: string; manager_name: string | null; outcome: string; stage_advanced_to: string | null; geo_verdict: string; geo_reason: string | null; distance_m: number | null; created_at: string; branch: { company: string; branch: string; city: string } | null };
type Home = { pace: Pace; today_meetings: Meeting[]; standups: { am: boolean; pm: boolean }; pipeline: Record<string, number>; users_onboarded: number };

export default function FieldToday() {
  const [d, setD] = useState<Home | null>(null);
  const [me, setMe] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [logging, setLogging] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const load = useCallback(() => { callBd<Home>({ action: "fo_home" }).then(setD).catch((e) => setError(e.message)); }, []);
  useEffect(() => { load(); callBd<{ full_name: string }>({ action: "whoami" }).then((r) => setMe(r.full_name)).catch(() => {}); }, [load]);

  const p = d?.pace;
  const pct = p ? Math.min(100, Math.round((p.today_done / Math.max(1, p.today_target)) * 100)) : 0;

  return (
    <RequireBd>
      <div className="split" style={{ alignItems: "center" }}>
        <h1 style={{ margin: 0 }}>Field ops</h1>
        {!logging && <button className="btn" onClick={() => { setLogging(true); setSaved(null); }}>Log a meeting</button>}
      </div>
      <div style={{ height: 12 }} />
      <FieldTabs />
      {error && <p className="error">{error}</p>}
      {saved && <p className="card" style={{ borderColor: "var(--good)" }}>{saved}</p>}
      {logging && <LogMeeting bdName={me} onCancel={() => setLogging(false)} onSaved={(msg) => { setLogging(false); setSaved(msg); load(); }} />}
      {!d && !error && <p className="muted">Loading…</p>}
      {d && p && (
        <>
          <div className="grid grid-3">
            <div className="card">
              <div className="stat-label">Today&apos;s meetings</div>
              <div className="stat-value">{p.today_done} / {p.today_target}</div>
              <div style={{ height: 6, background: "var(--line)", borderRadius: 3, marginTop: 8 }}>
                <div style={{ width: `${pct}%`, height: 6, background: pct >= 100 ? "var(--good)" : "var(--navy)", borderRadius: 3 }} />
              </div>
              <div className="muted" style={{ marginTop: 6 }}>{p.today_target > p.daily_target ? `${p.daily_target} a day + ${p.today_target - p.daily_target} carried from earlier this week` : `${p.daily_target} a day`}</div>
            </div>
            <div className="card">
              <div className="stat-label">This week (Mon–Sat)</div>
              <div className="stat-value">{p.week_done} / {p.weekly_target}</div>
              <div className="muted" style={{ marginTop: 6 }}>
                {p.backlog > 0 ? <span className="tag warn">{p.backlog} behind pace</span> : <span className="tag good">On pace</span>} · {p.hours_left.toFixed(1)} working hours left today
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Branch pipeline</div>
              <div style={{ marginTop: 6 }}>
                {FO_STAGES.map((s) => <div key={s} className="row"><span className={`tag ${FO_STAGE_TONE[s]}`}>{FO_STAGE_LABEL[s]}</span><strong>{d.pipeline[s] ?? 0}</strong></div>)}
              </div>
              <div className="muted">{d.users_onboarded} agents onboarded</div>
            </div>
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <span className="panel-title">Standups today: </span>
            <span className={`tag ${d.standups.am ? "good" : "warn"}`}>Morning {d.standups.am ? "filed" : "not filed"}</span>{" "}
            <span className={`tag ${d.standups.pm ? "good" : "warn"}`}>Evening {d.standups.pm ? "filed" : "not filed"}</span>
          </div>

          <h2>Today&apos;s meetings ({d.today_meetings.length})</h2>
          <div className="card">
            {d.today_meetings.length === 0 && <p className="muted">No meetings logged today.</p>}
            {d.today_meetings.map((m) => (
              <div key={m.id} className="row" style={{ alignItems: "flex-start", gap: 12 }}>
                <span>
                  <strong>{branchLabel(m.branch)}</strong> · {m.mode === "physical" ? "In person" : "Online"}
                  <br /><span className="muted">{m.manager_name ?? "—"} · {m.outcome}{m.stage_advanced_to ? ` · moved to ${FO_STAGE_LABEL[m.stage_advanced_to]}` : ""}</span>
                  <br /><span className={`tag ${m.geo_verdict === "verified" ? "good" : "warn"}`}>{m.geo_verdict === "verified" ? "Location verified" : "Location flagged"}</span> <span className="muted">{m.geo_reason}</span>
                </span>
                <span className="muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(m.created_at)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </RequireBd>
  );
}

function LogMeeting({ bdName, onCancel, onSaved }: { bdName: string; onCancel: () => void; onSaved: (msg: string) => void }) {
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [q, setQ] = useState("");
  const [branch, setBranch] = useState<Branch | null>(null);
  const [mode, setMode] = useState<"physical" | "online">("physical");
  const [f, setF] = useState({ manager_name: "", manager_phone: "", manager_email: "", outcome: FO_OUTCOMES[0] as string, stage: "", notes: "" });
  const [cap, setCap] = useState<Capture | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { callBd<{ branches: Branch[] }>({ action: "fo_branches" }).then((r) => setBranches(r.branches)).catch((e) => setError(e.message)); }, []);

  const matches = useMemo(() => {
    if (!branches) return [];
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return branches.filter((b) => `${b.branch} ${b.city} ${b.company} ${b.pincode} ${b.region}`.toLowerCase().includes(t)).slice(0, 30);
  }, [branches, q]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branch || !cap) return;
    setBusy(true); setError(null);
    try {
      const r = await callBd<{ meeting: { geo_verdict: string; geo_reason: string } }>({
        action: "fo_meeting_log", branch_id: branch.id, mode, manager_name: f.manager_name, manager_phone: f.manager_phone || null,
        manager_email: f.manager_email || null, outcome: f.outcome, stage_advanced_to: f.stage || null, notes: f.notes || null,
        photo_b64: cap.photo_b64, gps: cap.gps,
      });
      onSaved(`Meeting at ${branchLabel(branch)} saved. ${r.meeting.geo_verdict === "verified" ? "Location verified." : `Location flagged: ${r.meeting.geo_reason}`}`);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <form className="card" onSubmit={submit} style={{ marginBottom: 16 }}>
      <div className="panel-title">Log a branch meeting</div>
      {!branch ? (
        <label>Branch (search by branch, city, insurer or pincode)
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={branches ? `Search ${branches.length} branches…` : "Loading branches…"} autoFocus />
          {matches.length > 0 && (
            <div style={{ border: "1px solid var(--line)", borderRadius: 8, marginTop: 4, maxHeight: 260, overflowY: "auto", background: "#fff" }}>
              {matches.map((b) => (
                <button type="button" key={b.id} onClick={() => setBranch(b)} style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 10px", border: 0, borderBottom: "1px solid var(--line)", background: "transparent", cursor: "pointer" }}>
                  <strong>{b.branch}</strong>{b.city ? `, ${b.city}` : ""} · {b.company} <span className="muted">· {b.pincode} · {b.region}{b.my_stage ? ` · ${FO_STAGE_LABEL[b.my_stage]}` : ""}{!b.located ? " · location unknown" : ""}</span>
                </button>
              ))}
            </div>
          )}
          {q.trim().length >= 2 && branches && matches.length === 0 && <p className="muted">No branch matches.</p>}
        </label>
      ) : (
        <div className="row"><span><strong>{branchLabel(branch)}</strong> <span className="muted">· {branch.pincode} · {branch.region}{branch.my_stage ? ` · now ${FO_STAGE_LABEL[branch.my_stage]}` : ""}</span></span>
          <button type="button" className="btn secondary" style={{ padding: "4px 10px" }} onClick={() => { setBranch(null); setCap(null); }}>Change</button></div>
      )}
      {branch && (
        <>
          <label>Meeting type
            <select value={mode} onChange={(e) => setMode(e.target.value as "physical" | "online")}>
              <option value="physical">In person at the branch (photo + GPS)</option>
              <option value="online">Online (screenshot)</option>
            </select>
          </label>
          <div className="grid grid-3">
            <label>Manager name *<input value={f.manager_name} onChange={set("manager_name")} required minLength={2} /></label>
            <label>Manager mobile<input value={f.manager_phone} onChange={set("manager_phone")} inputMode="tel" /></label>
            <label>Manager email<input value={f.manager_email} onChange={set("manager_email")} type="email" /></label>
          </div>
          <div className="grid grid-2">
            <label>Meeting outcome<select value={f.outcome} onChange={set("outcome")}>{FO_OUTCOMES.map((o) => <option key={o}>{o}</option>)}</select></label>
            <label>Move branch pipeline to
              <select value={f.stage} onChange={set("stage")}>
                <option value="">No change</option>
                {FO_STAGES.map((s) => <option key={s} value={s}>{FO_STAGE_LABEL[s]}</option>)}
              </select>
            </label>
          </div>
          <label>Notes<textarea value={f.notes} onChange={set("notes")} rows={2} placeholder="What was discussed, next step…" /></label>
          <GeoCapture mode={mode} branchText={branchLabel(branch)} bdName={bdName || "BD"} value={cap} onChange={setCap} />
        </>
      )}
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn" type="submit" disabled={!branch || !cap || busy || f.manager_name.trim().length < 2}>{busy ? "Saving…" : "Save meeting"}</button>
        <button className="btn secondary" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

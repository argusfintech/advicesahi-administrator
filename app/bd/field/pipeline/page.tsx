"use client";

import { useCallback, useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { FieldTabs } from "@/components/FieldTabs";
import { callBd, fmtDate } from "@/lib/api";
import { FO_STAGES, FO_STAGE_LABEL, FO_STAGE_TONE, branchLabel } from "@/lib/field";
import { fmtPhone } from "@/lib/bd";

type Lead = {
  id: string; manager_name: string | null; manager_phone: string | null; manager_email: string | null; stage: string; users_onboarded: number;
  notes: string | null; updated_at: string; meetings: number; last_meeting_at: string | null;
  branch: { company: string; branch: string; city: string; region: string } | null;
};

export default function FieldPipeline() {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<Record<string, { stage: string; users: string; notes: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => { callBd<{ leads: Lead[] }>({ action: "fo_pipeline" }).then((r) => setLeads(r.leads)).catch((e) => setError(e.message)); }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (l: Lead) => {
    const e = edit[l.id]; if (!e) return;
    setBusy(l.id); setError(null);
    try {
      await callBd({ action: "fo_branch_lead_update", branch_lead_id: l.id, stage: e.stage, users_onboarded: Number(e.users) || 0, notes: e.notes || null });
      setEdit(({ [l.id]: _, ...rest }) => rest); load();
    } catch (err) { setError((err as Error).message); } finally { setBusy(null); }
  };

  return (
    <RequireBd>
      <h1>Field ops</h1>
      <FieldTabs />
      <p className="muted">A branch enters your pipeline when you log a meeting there. Its stage moves forward when a meeting advances it; you can also change it here.</p>
      {error && <p className="error">{error}</p>}
      {!leads && !error && <p className="muted">Loading…</p>}
      {leads && leads.length === 0 && <p className="card muted">No branches yet. Log your first branch meeting from Today.</p>}
      {leads && leads.length > 0 && (
        <div className="grid grid-3">
          {FO_STAGES.map((s) => {
            const col = leads.filter((l) => l.stage === s);
            return (
              <div key={s}>
                <h2><span className={`tag ${FO_STAGE_TONE[s]}`}>{FO_STAGE_LABEL[s]}</span> {col.length}</h2>
                {col.length === 0 && <p className="muted">None</p>}
                {col.map((l) => {
                  const e = edit[l.id];
                  return (
                    <div key={l.id} className="card" style={{ marginBottom: 10 }}>
                      <strong>{branchLabel(l.branch)}</strong>
                      <div className="muted">{l.branch?.region} · {l.meetings} meeting{l.meetings === 1 ? "" : "s"} · last {fmtDate(l.last_meeting_at)}</div>
                      <div style={{ marginTop: 6 }}>{l.manager_name ?? "—"} · {fmtPhone(l.manager_phone)}{l.manager_email ? ` · ${l.manager_email}` : ""}</div>
                      {s === "onboarded" && !e && <div style={{ marginTop: 6 }}><strong>{l.users_onboarded}</strong> agents onboarded</div>}
                      {l.notes && !e && <p className="muted" style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{l.notes}</p>}
                      {e ? (
                        <>
                          <label>Stage<select value={e.stage} onChange={(x) => setEdit({ ...edit, [l.id]: { ...e, stage: x.target.value } })}>{FO_STAGES.map((t) => <option key={t} value={t}>{FO_STAGE_LABEL[t]}</option>)}</select></label>
                          <label>Agents onboarded<input value={e.users} inputMode="numeric" onChange={(x) => setEdit({ ...edit, [l.id]: { ...e, users: x.target.value.replace(/\D/g, "") } })} /></label>
                          <label>Notes<textarea rows={2} value={e.notes} onChange={(x) => setEdit({ ...edit, [l.id]: { ...e, notes: x.target.value } })} /></label>
                          <div className="actions">
                            <button className="btn" disabled={busy === l.id} onClick={() => save(l)}>Save</button>
                            <button className="btn secondary" onClick={() => setEdit(({ [l.id]: _, ...rest }) => rest)}>Cancel</button>
                          </div>
                        </>
                      ) : (
                        <div className="actions"><button className="btn secondary" style={{ padding: "4px 10px" }} onClick={() => setEdit({ ...edit, [l.id]: { stage: l.stage, users: String(l.users_onboarded), notes: l.notes ?? "" } })}>Update</button></div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </RequireBd>
  );
}

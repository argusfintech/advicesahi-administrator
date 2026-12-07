"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { RaiseTicket } from "@/components/RaiseTicket";
import { callBd, fmtDate, fmtDateTime } from "@/lib/api";
import {
  ACTIVITY_LABEL, MANUAL_STAGES, OBJECTIONS, OUTCOMES, SOURCES, STATUS_LABEL,
  appInviteLink, fmtPhone, sourceLabel, statusTone,
} from "@/lib/bd";

type Lead = {
  id: string; full_name: string; phone: string; email: string | null; source: string; territory: string | null;
  notes: string | null; stage: string; status: string; dnd_flagged: boolean; linked_advisor_id: string | null;
  linked_at: string | null; last_activity_at: string | null; created_at: string;
};
type Activity = { id: string; type: string; notes: string | null; outcome: string | null; objection_category: string | null; duration_seconds: number | null; created_at: string };
type Ticket = { id: string; category: string; description: string; status: string; resolution_notes: string | null; created_at: string };
type Detail = { lead: Lead; activities: Activity[]; tickets: Ticket[]; calling_window_open: boolean };

const LOG_TYPES = [
  { key: "cold_call", label: "Cold call" }, { key: "follow_up", label: "Follow-up call" },
  { key: "whatsapp_sent", label: "WhatsApp" }, { key: "demo_booked", label: "Demo booked" },
  { key: "demo_done", label: "Demo done" }, { key: "objection", label: "Objection" },
  { key: "note", label: "Note" }, { key: "lost", label: "Lost" },
];
const MIN_NOTES: Record<string, number> = { demo_done: 20, lost: 20 };

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<"" | "edit" | "ticket">("");

  const load = useCallback(() => {
    callBd<Detail>({ action: "lead_detail", lead_id: id }).then(setD).catch((e) => setError(e.message));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const sendInvite = async () => {
    if (!d) return;
    window.open(appInviteLink(d.lead.phone, d.lead.full_name), "_blank", "noopener");
    try { await callBd({ action: "activity_log", lead_id: d.lead.id, type: "whatsapp_sent", notes: "Sent the app download link" }); } catch { /* the link still opened */ }
    load();
  };

  const remove = async () => {
    if (!d || !window.confirm(`Delete ${d.lead.full_name} and all their activity? This can't be undone.`)) return;
    try { await callBd({ action: "lead_delete", lead_id: d.lead.id }); router.replace("/bd/leads"); }
    catch (e) { setError((e as Error).message); }
  };

  return (
    <RequireBd>
      <p><Link href="/bd/leads">← Leads</Link></p>
      {error && <p className="error">{error}</p>}
      {!d && !error && <p className="muted">Loading…</p>}
      {d && (
        <>
          <div className="split" style={{ alignItems: "center" }}>
            <h1 style={{ margin: 0 }}>{d.lead.full_name}</h1>
            <span className={`tag ${statusTone(d.lead.status)}`} style={{ fontSize: 14 }}>{STATUS_LABEL[d.lead.status] ?? d.lead.status}</span>
          </div>
          <div className="actions">
            <a className="btn" href={`tel:+${d.lead.phone}`}>Call {fmtPhone(d.lead.phone)}</a>
            <button className="btn secondary" onClick={sendInvite}>Send app link on WhatsApp</button>
            <button className="btn secondary" onClick={() => setPanel(panel === "edit" ? "" : "edit")}>Edit</button>
            <button className="btn secondary" onClick={() => setPanel(panel === "ticket" ? "" : "ticket")}>Raise ticket</button>
            {d.lead.linked_advisor_id && <Link className="btn secondary" href={`/bd/advisors/${d.lead.linked_advisor_id}`}>View advisor</Link>}
            {!d.lead.linked_advisor_id && <button className="btn danger" onClick={remove}>Delete</button>}
          </div>

          {panel === "edit" && <EditLead lead={d.lead} onDone={() => { setPanel(""); load(); }} />}
          {panel === "ticket" && <RaiseTicket leadId={d.lead.id} onDone={() => { setPanel(""); load(); }} />}

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="panel-title">Details</div>
              <div className="row"><span className="muted">Phone</span><span>{fmtPhone(d.lead.phone)}{d.lead.dnd_flagged && <> <span className="tag bad">DND</span></>}</span></div>
              <div className="row"><span className="muted">Email</span><span>{d.lead.email ?? "—"}</span></div>
              <div className="row"><span className="muted">Source</span><span>{sourceLabel(d.lead.source)}</span></div>
              <div className="row"><span className="muted">Territory</span><span>{d.lead.territory ?? "—"}</span></div>
              <div className="row"><span className="muted">Added</span><span>{fmtDate(d.lead.created_at)}</span></div>
              {d.lead.linked_at && <div className="row"><span className="muted">Signed up</span><span>{fmtDate(d.lead.linked_at)}</span></div>}
              {d.lead.notes && <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{d.lead.notes}</p>}
            </div>
            {d.lead.linked_advisor_id
              ? <div className="card"><div className="panel-title">Signed up</div><p className="muted">This lead joined AdviceSahi as an advisor. Their status now updates automatically from their account.</p></div>
              : <LogActivity lead={d.lead} windowOpen={d.calling_window_open} onDone={load} />}
          </div>

          {d.tickets.length > 0 && (
            <>
              <h2>Tickets</h2>
              <div className="card">
                {d.tickets.map((t) => (
                  <div key={t.id} className="row" style={{ alignItems: "flex-start" }}>
                    <span><strong>{t.category}</strong> · {t.description}{t.resolution_notes && <><br /><span className="muted">Resolution: {t.resolution_notes}</span></>}</span>
                    <span><span className={`tag ${t.status === "resolved" ? "good" : "warn"}`}>{t.status}</span></span>
                  </div>
                ))}
              </div>
            </>
          )}

          <h2>Activity</h2>
          <div className="card">
            {d.activities.length === 0 && <p className="muted">No activity yet.</p>}
            {d.activities.map((a) => (
              <div key={a.id} className="row" style={{ alignItems: "flex-start", gap: 16 }}>
                <span>
                  <strong>{ACTIVITY_LABEL[a.type] ?? a.type}</strong>
                  {a.outcome && <> · {a.outcome.replace(/_/g, " ")}</>}
                  {a.objection_category && <> · {a.objection_category}</>}
                  {a.duration_seconds ? <> · {Math.round(a.duration_seconds / 60)} min</> : null}
                  {a.notes && <><br /><span style={{ whiteSpace: "pre-wrap" }}>{a.notes}</span></>}
                </span>
                <span className="muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(a.created_at)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </RequireBd>
  );
}

function LogActivity({ lead, windowOpen, onDone }: { lead: Lead; windowOpen: boolean; onDone: () => void }) {
  const [type, setType] = useState("cold_call");
  const [connected, setConnected] = useState(true);
  const [outcome, setOutcome] = useState("");
  const [objection, setObjection] = useState("");
  const [minutes, setMinutes] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isCall = type === "cold_call" || type === "follow_up";
  const callBlocked = isCall && (!windowOpen || lead.dnd_flagged);
  const minNotes = MIN_NOTES[type] ?? (isCall && notes.trim() ? 10 : 0);
  const notesShort = notes.trim().length < minNotes;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await callBd({
        action: "activity_log", lead_id: lead.id, type, notes: notes.trim() || null,
        connected: type === "cold_call" ? connected : undefined,
        outcome: type !== "cold_call" && outcome ? outcome : null,
        objection_category: type === "objection" && objection ? objection : null,
        duration_seconds: isCall && minutes ? Math.round(Number(minutes) * 60) : null,
      });
      setNotes(""); setOutcome(""); setObjection(""); setMinutes("");
      onDone();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <form className="card" onSubmit={submit}>
      <div className="panel-title">Log activity</div>
      <label>Type
        <select value={type} onChange={(e) => setType(e.target.value)}>
          {LOG_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
      </label>
      {isCall && !windowOpen && <p className="error">Calls can be logged only between 9 AM and 9 PM IST (TRAI).</p>}
      {isCall && lead.dnd_flagged && <p className="error">This number is flagged DND. Ask an admin before calling.</p>}
      {type === "cold_call" && (
        <label>Connected?
          <select value={connected ? "yes" : "no"} onChange={(e) => setConnected(e.target.value === "yes")}>
            <option value="yes">Yes</option><option value="no">No answer</option>
          </select>
        </label>
      )}
      {(type === "follow_up" || type === "demo_done") && (
        <label>Outcome
          <select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="">Select outcome</option>{OUTCOMES.map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
      )}
      {type === "objection" && (
        <label>Objection
          <select value={objection} onChange={(e) => setObjection(e.target.value)} required>
            <option value="">Select category</option>{OBJECTIONS.map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
      )}
      {isCall && <label>Duration in minutes (optional)<input value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" /></label>}
      <label>Notes{minNotes ? ` (at least ${minNotes} characters)` : ""}
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} required={!!MIN_NOTES[type]} />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn" type="submit" disabled={busy || callBlocked || notesShort}>{busy ? "Saving…" : "Log"}</button>
      </div>
    </form>
  );
}

function EditLead({ lead, onDone }: { lead: Lead; onDone: () => void }) {
  const [f, setF] = useState({
    full_name: lead.full_name, email: lead.email ?? "", source: lead.source, territory: lead.territory ?? "",
    notes: lead.notes ?? "", stage: lead.stage, stage_note: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const stageChanged = f.stage !== lead.stage;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await callBd({
        action: "lead_update", lead_id: lead.id, full_name: f.full_name, email: f.email || null, source: f.source,
        territory: f.territory || null, notes: f.notes || null,
        ...(stageChanged && !lead.linked_advisor_id ? { stage: f.stage, stage_note: f.stage_note || null } : {}),
      });
      onDone();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <form className="card" onSubmit={submit} style={{ marginTop: 16 }}>
      <div className="panel-title">Edit lead</div>
      <div className="grid grid-2">
        <label>Full name<input value={f.full_name} onChange={set("full_name")} required minLength={2} /></label>
        <label>Email<input value={f.email} onChange={set("email")} type="email" /></label>
        <label>Source<select value={f.source} onChange={set("source")}>{SOURCES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <label>Territory<input value={f.territory} onChange={set("territory")} /></label>
        {!lead.linked_advisor_id && (
          <label>Stage<select value={f.stage} onChange={set("stage")}>{MANUAL_STAGES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
        )}
      </div>
      {stageChanged && (
        <label>Why the change?{f.stage === "lost" ? " (at least 20 characters)" : " (optional)"}
          <input value={f.stage_note} onChange={set("stage_note")} />
        </label>
      )}
      <label>Notes<textarea value={f.notes} onChange={set("notes")} rows={3} /></label>
      <p className="muted">The phone number can&apos;t be changed: it&apos;s how a signup is matched to you.</p>
      {error && <p className="error">{error}</p>}
      <div className="actions"><button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button></div>
    </form>
  );
}

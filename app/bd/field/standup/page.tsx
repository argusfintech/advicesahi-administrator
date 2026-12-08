"use client";

import { useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { FieldTabs } from "@/components/FieldTabs";
import { callBd, fmtDateTime } from "@/lib/api";
import { AM_Q, PM_Q } from "@/lib/field";

type Entry = { q1: string | null; q2: string | null; q3: string | null; q4: string | null; updated_at: string } | null;

export default function FieldStandup() {
  const [d, setD] = useState<{ date: string; am: Entry; pm: Entry } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { callBd<{ date: string; am: Entry; pm: Entry }>({ action: "fo_standup_get" }).then(setD).catch((e) => setError(e.message)); }, []);
  return (
    <RequireBd>
      <h1>Field ops</h1>
      <FieldTabs />
      {error && <p className="error">{error}</p>}
      {!d && !error && <p className="muted">Loading…</p>}
      {d && (
        <div className="grid grid-2">
          <Form title="Morning standup" period="am" qs={AM_Q} initial={d.am} />
          <Form title="Evening reflection" period="pm" qs={PM_Q} initial={d.pm} />
        </div>
      )}
    </RequireBd>
  );
}

function Form({ title, period, qs, initial }: { title: string; period: "am" | "pm"; qs: string[]; initial: Entry }) {
  const [a, setA] = useState([initial?.q1 ?? "", initial?.q2 ?? "", initial?.q3 ?? "", initial?.q4 ?? ""]);
  const [savedAt, setSavedAt] = useState<string | null>(initial?.updated_at ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await callBd({ action: "fo_standup_save", period, q1: a[0], q2: a[1], q3: a[2], q4: a[3] }); setSavedAt(new Date().toISOString()); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="card" onSubmit={save}>
      <div className="split"><div className="panel-title">{title}</div>{savedAt && <span className="tag good">Saved {fmtDateTime(savedAt)}</span>}</div>
      {qs.map((q, i) => (
        <label key={i}>{q}<textarea rows={2} value={a[i]} onChange={(e) => setA(a.map((x, j) => (j === i ? e.target.value : x)))} /></label>
      ))}
      {error && <p className="error">{error}</p>}
      <div className="actions"><button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : `Save ${period === "am" ? "standup" : "reflection"}`}</button></div>
    </form>
  );
}

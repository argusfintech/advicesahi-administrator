"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { callBd, fmtDate } from "@/lib/api";
import { SOURCES, STATUS_LABEL, STATUS_ORDER, fmtPhone, sourceLabel, statusTone } from "@/lib/bd";

type Lead = {
  id: string; full_name: string; phone: string; email: string | null; source: string; territory: string | null;
  status: string; dnd_flagged: boolean; last_activity_at: string | null; created_at: string;
};
type ImportRow = { full_name: string; phone: string; email?: string | null; source?: string | null; notes?: string | null };

const TEMPLATE = "Name,Phone,Email,Source,Notes\nRavi Kumar,9876543210,ravi@example.com,referral,Met at branch meeting\n";

/** Minimal CSV parser: quoted fields, commas and newlines inside quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); cur = "";
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}

function toImportRows(text: string): { rows: ImportRow[]; error?: string } {
  const all = parseCsv(text.replace(/^﻿/, ""));
  if (all.length < 2) return { rows: [], error: "The file has no rows under the header." };
  const head = all[0].map((h) => h.trim().toLowerCase());
  const idx = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iName = idx("name", "full name", "full_name"), iPhone = idx("phone", "mobile", "phone number");
  if (iName < 0 || iPhone < 0) return { rows: [], error: "The header must include Name and Phone columns." };
  const iEmail = idx("email"), iSource = idx("source"), iNotes = idx("notes", "note");
  const rows = all.slice(1).map((r) => ({
    full_name: (r[iName] ?? "").trim(), phone: (r[iPhone] ?? "").trim(),
    email: iEmail >= 0 ? (r[iEmail] ?? "").trim() || null : null,
    source: iSource >= 0 ? (r[iSource] ?? "").trim() || null : null,
    notes: iNotes >= 0 ? (r[iNotes] ?? "").trim() || null : null,
  }));
  if (rows.length > 1000) return { rows: [], error: "Up to 1,000 rows per file." };
  return { rows };
}

function LeadsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [search, setSearch] = useState("");
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(params.get("add") === "1");
  const [showImport, setShowImport] = useState(false);

  const load = useCallback(() => {
    callBd<{ leads: Lead[]; counts: Record<string, number> }>({ action: "leads_list", search: search || undefined, status: status || undefined })
      .then((r) => { setLeads(r.leads); setCounts(r.counts); }).catch((e) => setError(e.message));
  }, [search, status]);
  useEffect(() => { const t = setTimeout(load, search ? 300 : 0); return () => clearTimeout(t); }, [load, search]);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <>
      <div className="split" style={{ alignItems: "center", marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>Leads</h1>
        <div className="actions" style={{ marginTop: 0 }}>
          <button className="btn" onClick={() => { setShowAdd(!showAdd); setShowImport(false); }}>Add lead</button>
          <button className="btn secondary" onClick={() => { setShowImport(!showImport); setShowAdd(false); }}>Import CSV</button>
        </div>
      </div>

      {showAdd && <AddLead onDone={(id) => router.push(`/bd/leads/${id}`)} onCancel={() => setShowAdd(false)} />}
      {showImport && <ImportLeads onDone={() => { setShowImport(false); load(); }} />}

      <div className="actions" style={{ marginBottom: 12 }}>
        <button className={`btn ${status ? "secondary" : ""}`} onClick={() => setStatus("")}>All ({total})</button>
        {STATUS_ORDER.filter((s) => counts[s]).map((s) => (
          <button key={s} className={`btn ${status === s ? "" : "secondary"}`} onClick={() => setStatus(s)}>
            {STATUS_LABEL[s]} ({counts[s]})
          </button>
        ))}
      </div>
      <input placeholder="Search by name, email or phone…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 12 }} />

      {error && <p className="error">{error}</p>}
      {!leads && !error && <p className="muted">Loading…</p>}
      {leads && leads.length === 0 && <p className="card muted">{total === 0 ? "No leads yet. Add your first lead or import a CSV." : "No leads match."}</p>}
      {leads && leads.length > 0 && (
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>Source</th><th>Status</th><th>Last activity</th><th>Added</th></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td><Link href={`/bd/leads/${l.id}`}>{l.full_name}</Link>{l.dnd_flagged && <> <span className="tag bad">DND</span></>}</td>
                <td>{fmtPhone(l.phone)}</td>
                <td>{sourceLabel(l.source)}</td>
                <td><span className={`tag ${statusTone(l.status)}`}>{STATUS_LABEL[l.status] ?? l.status}</span></td>
                <td>{fmtDate(l.last_activity_at)}</td>
                <td>{fmtDate(l.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function AddLead({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const [f, setF] = useState({ full_name: "", phone: "", email: "", source: "cold", territory: "", notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await callBd<{ lead: { id: string } }>({
        action: "lead_create", full_name: f.full_name, phone: f.phone, email: f.email || null,
        source: f.source, territory: f.territory || null, notes: f.notes || null,
      });
      onDone(r.lead.id);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <form className="card" onSubmit={submit} style={{ marginBottom: 16 }}>
      <div className="panel-title">Add a lead</div>
      <div className="grid grid-2">
        <label>Full name *<input value={f.full_name} onChange={set("full_name")} required minLength={2} placeholder="As it should appear in your pipeline" /></label>
        <label>Mobile *<input value={f.phone} onChange={set("phone")} required inputMode="tel" placeholder="98765 43210" /></label>
        <label>Email<input value={f.email} onChange={set("email")} type="email" /></label>
        <label>Source *<select value={f.source} onChange={set("source")}>{SOURCES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <label>Territory<input value={f.territory} onChange={set("territory")} placeholder="e.g. Coimbatore" /></label>
      </div>
      <label>Notes<textarea value={f.notes} onChange={set("notes")} rows={3} placeholder="First impression, what you discussed, next steps…" /></label>
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save lead"}</button>
        <button className="btn secondary" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function ImportLeads({ onDone }: { onDone: () => void }) {
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; failed: number; results: { row: number; error?: string }[] } | null>(null);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null); setResult(null); setRows(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) { setError("Upload a .csv file. In Excel, use File → Save As → CSV."); return; }
    const parsed = toImportRows(await file.text());
    if (parsed.error) setError(parsed.error); else setRows(parsed.rows);
  };

  const run = async () => {
    if (!rows) return;
    setBusy(true); setError(null);
    try { setResult(await callBd({ action: "leads_import", rows })); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`;

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="panel-title">Import leads from CSV</div>
      <p className="muted">Columns: Name, Phone (required), Email, Source, Notes. Up to 1,000 rows. <a href={templateHref} download="bd-leads-template.csv">Download template</a></p>
      <input type="file" accept=".csv,text/csv" onChange={pick} />
      {rows && !result && <p>{rows.length} rows ready.</p>}
      {error && <p className="error">{error}</p>}
      {result && (
        <>
          <p><strong>{result.created}</strong> added, <strong>{result.failed}</strong> skipped.</p>
          {result.results.length > 0 && (
            <div style={{ maxHeight: 200, overflow: "auto" }}>
              {result.results.map((r) => <div key={r.row} className="row"><span>Row {r.row}</span><span className="muted">{r.error}</span></div>)}
            </div>
          )}
        </>
      )}
      <div className="actions">
        {!result && <button className="btn" onClick={run} disabled={!rows || busy}>{busy ? "Importing…" : "Import"}</button>}
        {result && <button className="btn" onClick={onDone}>Done</button>}
      </div>
    </div>
  );
}

export default function LeadsPage() {
  return (
    <RequireBd>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <LeadsInner />
      </Suspense>
    </RequireBd>
  );
}

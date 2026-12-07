"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { RaiseTicket } from "@/components/RaiseTicket";
import { callBd, fmtDate } from "@/lib/api";

type Ticket = { id: string; lead_id: string | null; lead_name: string | null; category: string; description: string; status: string; resolution_notes: string | null; created_at: string };

export default function BdTicketsPage() {
  const [rows, setRows] = useState<Ticket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => { callBd<{ tickets: Ticket[] }>({ action: "tickets_list" }).then((r) => setRows(r.tickets)).catch((e) => setError(e.message)); }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <RequireBd>
      <div className="split" style={{ alignItems: "center" }}>
        <h1 style={{ margin: 0 }}>Tickets</h1>
        <button className="btn" onClick={() => setAdding(!adding)}>Raise ticket</button>
      </div>
      {adding && <RaiseTicket leadId={null} onDone={() => { setAdding(false); load(); }} />}
      {error && <p className="error">{error}</p>}
      {!rows && !error && <p className="muted">Loading…</p>}
      {rows && rows.length === 0 && <p className="card muted" style={{ marginTop: 16 }}>No tickets yet. Raise one when a lead hits a tech or payment problem.</p>}
      {rows && rows.length > 0 && (
        <table style={{ marginTop: 16 }}>
          <thead><tr><th>Raised</th><th>Lead</th><th>Category</th><th>Issue</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td>{fmtDate(t.created_at)}</td>
                <td>{t.lead_id ? <Link href={`/bd/leads/${t.lead_id}`}>{t.lead_name ?? "Lead"}</Link> : "—"}</td>
                <td>{t.category}</td>
                <td>{t.description}{t.resolution_notes && <div className="muted">Resolution: {t.resolution_notes}</div>}</td>
                <td><span className={`tag ${t.status === "resolved" ? "good" : "warn"}`}>{t.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </RequireBd>
  );
}

"use client";

import { useState } from "react";
import { callBd } from "@/lib/api";

/** BD → admin team ticket, optionally about one of the BD's leads. */
export function RaiseTicket({ leadId, onDone }: { leadId: string | null; onDone: () => void }) {
  const [category, setCategory] = useState<"tech" | "payment" | "other">("tech");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await callBd({ action: "ticket_create", lead_id: leadId, category, description }); onDone(); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <form className="card" onSubmit={submit} style={{ marginTop: 16 }}>
      <div className="panel-title">Raise a ticket for the admin team</div>
      <label>Category
        <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
          <option value="tech">Tech issue</option><option value="payment">Payment issue</option><option value="other">Other</option>
        </select>
      </label>
      <label>What happened?<textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} required minLength={5} /></label>
      {error && <p className="error">{error}</p>}
      <div className="actions"><button className="btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Raise ticket"}</button></div>
    </form>
  );
}

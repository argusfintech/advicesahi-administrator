"use client";

import { useState } from "react";
import { callAdmin, callBd } from "@/lib/api";

/** Opens a meeting's proof photo through a 15-minute signed URL. */
export function ProofLink({ meetingId, as }: { meetingId: string; as: "bd" | "admin" }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const load = async () => {
    setBusy(true); setErr(false);
    try {
      const r = as === "bd"
        ? await callBd<{ url: string }>({ action: "fo_proof_url", meeting_id: meetingId })
        : await callAdmin<{ url: string }>({ action: "fo_proof_url", meeting_id: meetingId });
      setUrl(r.url);
    } catch { setErr(true); } finally { setBusy(false); }
  };
  if (url) return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
      <img src={url} alt="Meeting proof" style={{ width: 140, borderRadius: 6, display: "block" }} />
    </a>
  );
  return <button type="button" className="btn secondary" style={{ padding: "4px 10px", fontSize: 13 }} onClick={load} disabled={busy}>{err ? "Retry photo" : busy ? "Loading…" : "View photo"}</button>;
}

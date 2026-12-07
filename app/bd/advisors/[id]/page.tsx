"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RequireBd } from "@/components/RequireBd";
import { callBd, fmtDate } from "@/lib/api";
import { fmtPhone } from "@/lib/bd";

type Detail = {
  advisor: {
    id: string; display_name: string; photo_signed_url: string | null; bio: string | null; city: string | null; state: string | null;
    category: string; languages: string[] | null; years_experience: number | null; company_name: string | null;
    irdai_license_no: string | null; arn_no: string | null; verified: boolean; irdai_rejected_at: string | null; irdai_rejection_note: string | null;
    listing_status: string; profile_completeness: number | null; referral_source: string | null; created_at: string;
    phone: string | null; last_sign_in_at: string | null;
  };
  subscriptions: { tier: string; status: string; trial_ends_at: string | null; current_period_end: string | null; created_at: string }[];
  counts: { clients: number; policies: number; report_links: number };
  lead: { id: string; full_name: string; created_at: string; linked_at: string | null };
};

export default function BdAdvisorDetail() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPhone, setShowPhone] = useState(false);

  useEffect(() => { callBd<Detail>({ action: "advisor_detail", advisor_id: id }).then(setD).catch((e) => setError(e.message)); }, [id]);

  const a = d?.advisor;
  const irdai = a ? (a.verified ? "Approved" : a.irdai_rejected_at ? "Rejected" : a.irdai_license_no ? "Pending approval" : "No IRDAI number") : "";
  const masked = a?.phone ? `+91 ••••• ${a.phone.replace(/\D/g, "").slice(-5)}` : "—";

  return (
    <RequireBd>
      <p><Link href="/bd/advisors">← Advisors</Link></p>
      {error && <p className="error">{error}</p>}
      {!d && !error && <p className="muted">Loading…</p>}
      {d && a && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
            {a.photo_signed_url
              // eslint-disable-next-line @next/next/no-img-element -- signed URL
              ? <img src={a.photo_signed_url} alt={a.display_name} style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover" }} />
              : <span style={{ width: 72, height: 72, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "var(--navy)", color: "#fff", fontSize: 28, fontWeight: 600 }}>{(a.display_name[0] ?? "?").toUpperCase()}</span>}
            <div>
              <h1 style={{ margin: 0 }}>{a.display_name}</h1>
              <div className="muted">{a.category.replace(/_/g, " ")} · {a.city ?? "—"}{a.state ? `, ${a.state}` : ""}</div>
            </div>
          </div>

          <div className="grid grid-3">
            <div className="card"><div className="stat-label">Clients</div><div className="stat-value">{d.counts.clients}</div></div>
            <div className="card"><div className="stat-label">Policies</div><div className="stat-value">{d.counts.policies}</div></div>
            <div className="card"><div className="stat-label">Report links sent</div><div className="stat-value">{d.counts.report_links}</div></div>
          </div>

          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="panel-title">Profile</div>
              <div className="row"><span className="muted">Phone</span><span>{showPhone ? fmtPhone(a.phone) : masked} <button className="btn secondary" style={{ padding: "2px 8px", fontSize: 12 }} onClick={() => setShowPhone(!showPhone)}>{showPhone ? "Hide" : "Show"}</button></span></div>
              <div className="row"><span className="muted">IRDAI</span><span>{irdai}{a.irdai_license_no ? ` · ${a.irdai_license_no}` : ""}</span></div>
              {a.irdai_rejection_note && <div className="row"><span className="muted">Rejection reason</span><span>{a.irdai_rejection_note}</span></div>}
              {a.arn_no && <div className="row"><span className="muted">ARN</span><span>{a.arn_no.toUpperCase()}</span></div>}
              <div className="row"><span className="muted">Company</span><span>{a.company_name ?? "—"}</span></div>
              <div className="row"><span className="muted">Experience</span><span>{a.years_experience != null ? `${a.years_experience} years` : "—"}</span></div>
              <div className="row"><span className="muted">Languages</span><span>{(a.languages ?? []).join(", ") || "—"}</span></div>
              <div className="row"><span className="muted">Listing</span><span>{a.listing_status}</span></div>
              <div className="row"><span className="muted">Profile complete</span><span>{a.profile_completeness != null ? `${Math.round(Number(a.profile_completeness) * 100)}%` : "—"}</span></div>
              <div className="row"><span className="muted">Joined</span><span>{fmtDate(a.created_at)}</span></div>
              <div className="row"><span className="muted">Last sign-in</span><span>{fmtDate(a.last_sign_in_at)}</span></div>
              {a.bio && <p style={{ marginBottom: 0 }}>{a.bio}</p>}
            </div>
            <div>
              <div className="card">
                <div className="panel-title">Plan history</div>
                {d.subscriptions.length === 0 && <p className="muted">No plan started yet.</p>}
                {d.subscriptions.map((s, i) => (
                  <div key={i} className="row"><span>{s.tier} · {s.status.replace(/_/g, " ")}{s.status === "trialing" && s.trial_ends_at ? ` (ends ${fmtDate(s.trial_ends_at)})` : ""}</span><span className="muted">{fmtDate(s.created_at)}</span></div>
                ))}
              </div>
              <div className="card" style={{ marginTop: 16 }}>
                <div className="panel-title">Your lead</div>
                <div className="row"><span className="muted">Lead</span><Link href={`/bd/leads/${d.lead.id}`}>{d.lead.full_name}</Link></div>
                <div className="row"><span className="muted">Added</span><span>{fmtDate(d.lead.created_at)}</span></div>
                <div className="row"><span className="muted">Signed up</span><span>{fmtDate(d.lead.linked_at)}</span></div>
              </div>
            </div>
          </div>
        </>
      )}
    </RequireBd>
  );
}

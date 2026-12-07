"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { clearRole } from "@/lib/api";

const OTP_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-otp`;

// OTP-only login (Twilio Verify). admin-otp is the gate for both steps:
// "request" sends a code only to a phone in admin_users and says so plainly
// when a number isn't an administrator; "verify" checks the code on the
// server and hands back a session only for an admin (a non-admin's session
// is revoked at once). Founder decision 2026-11-29.
const MESSAGES: Record<string, string> = {
  not_admin: "This number doesn't have access to this dashboard.",
  rate_limited: "Too many tries. Please wait 15 minutes.",
  invalid_phone: "Enter a valid 10-digit Indian mobile number.",
  bad_code: "That code didn't match. Try again.",
  send_failed: "Could not send the code. Try again in a minute.",
};

async function otp(body: Record<string, string>): Promise<{ ok: boolean; reason?: string; role?: "admin" | "bd"; session?: { access_token: string; refresh_token: string } }> {
  try {
    const res = await fetch(OTP_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return await res.json();
  } catch {
    return { ok: false, reason: "send_failed" };
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const e164 = () => `+91${phone.replace(/\D/g, "").slice(-10)}`;

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await otp({ action: "request", phone: e164() });
    setBusy(false);
    if (!r.ok) { setError(MESSAGES[r.reason ?? ""] ?? MESSAGES.send_failed); return; }
    setCodeSent(true);
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await otp({ action: "verify", phone: e164(), code: code.trim() });
    if (!r.ok || !r.session) {
      setBusy(false);
      setError(MESSAGES[r.reason ?? ""] ?? MESSAGES.bad_code);
      return;
    }
    clearRole();
    const { error: sessErr } = await supabase.auth.setSession(r.session);
    setBusy(false);
    if (sessErr) { setError("Sign-in failed. Try again."); return; }
    router.replace(r.role === "bd" ? "/bd" : "/dashboard");
  };

  return (
    <div className="card form-narrow">
      <h1>AdviceSahi staff sign-in</h1>
      {!codeSent ? (
        <form onSubmit={sendCode}>
          <label>Mobile number
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" autoComplete="tel" required autoFocus />
          </label>
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button className="btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send code"}</button>
          </div>
        </form>
      ) : (
        <form onSubmit={verifyCode}>
          <p>Code sent to {e164()}.</p>
          <label>6-digit code
            <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" required autoFocus />
          </label>
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button className="btn" type="submit" disabled={busy}>{busy ? "Verifying…" : "Verify"}</button>
          </div>
        </form>
      )}
    </div>
  );
}

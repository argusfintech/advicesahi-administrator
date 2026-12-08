import { supabase } from "./supabase";

const API_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-api`;
const BD_API_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/bd-api`;

export type AdminAction =
  | { action: "whoami" }
  | { action: "summary" }
  | { action: "advisors_list" }
  | { action: "advisor_detail"; advisor_id: string }
  | { action: "clients_list"; search?: string }
  | { action: "client_detail"; key: string }
  | { action: "reports_list" }
  | { action: "report_detail"; report_id: string }
  | { action: "tickets_list" }
  | { action: "policy_import_issues_list" }
  | { action: "subscription_assign"; advisor_id: string; tier: "starter" | "pro" | "elite"; reason: string }
  | { action: "subscription_cancel"; subscription_id: string; reason: string }
  | { action: "addon_set"; subscription_id: string; lead_topup_credits: number; reason: string }
  | { action: "irdai_list" }
  | { action: "irdai_approve"; advisor_id: string; reason: string }
  | { action: "irdai_reject"; advisor_id: string; reason: string }
  | { action: "incidents_list" }
  | { action: "incident_log"; summary: string; affected_table?: string; affected_principal_count?: number }
  | { action: "incident_update"; incident_id: string; status?: "open" | "contained" | "closed"; board_notified?: boolean; principals_notified?: boolean }
  | { action: "bd_team" }
  | { action: "bd_leads_all"; bd_user_id?: string }
  | { action: "bd_lead_set_dnd"; lead_id: string; dnd_flagged: boolean; reason: string }
  | { action: "bd_tickets_list" }
  | { action: "bd_member_detail"; bd_user_id: string }
  | { action: "bd_lead_detail"; lead_id: string }
  | { action: "fo_overview" }
  | { action: "fo_bd_field"; bd_user_id: string }
  | { action: "fo_proof_url"; meeting_id: string }
  | { action: "bd_ticket_resolve"; ticket_id: string; resolution_notes: string };

/** BD (business development) actions — bd-api only ever answers an active
 *  BD, and only with that BD's own leads and the advisors they brought in. */
export type BdAction =
  | { action: "whoami" }
  | { action: "home" }
  | { action: "leads_list"; search?: string; status?: string }
  | { action: "lead_create"; full_name: string; phone: string; email?: string | null; source: string; territory?: string | null; notes?: string | null }
  | { action: "leads_import"; rows: { full_name: string; phone: string; email?: string | null; source?: string | null; notes?: string | null }[] }
  | { action: "lead_detail"; lead_id: string }
  | { action: "lead_update"; lead_id: string; full_name?: string; email?: string | null; source?: string; territory?: string | null; notes?: string | null; stage?: string; stage_note?: string | null }
  | { action: "lead_delete"; lead_id: string }
  | { action: "activity_log"; lead_id: string; type: string; notes?: string | null; outcome?: string | null; objection_category?: string | null; duration_seconds?: number | null; connected?: boolean }
  | { action: "ticket_create"; lead_id?: string | null; category: "tech" | "payment" | "other"; description: string }
  | { action: "tickets_list" }
  | { action: "advisors_list" }
  | { action: "advisor_detail"; advisor_id: string }
  | { action: "fo_home" }
  | { action: "fo_branches" }
  | { action: "fo_meeting_log"; branch_id: string; mode: "physical" | "online"; manager_name: string; manager_phone?: string | null; manager_email?: string | null; outcome: string; stage_advanced_to?: string | null; notes?: string | null; photo_b64: string; gps?: { lat: number; lng: number; acc: number } | null }
  | { action: "fo_meetings_list" }
  | { action: "fo_proof_url"; meeting_id: string }
  | { action: "fo_pipeline" }
  | { action: "fo_branch_lead_update"; branch_lead_id: string; stage?: string; users_onboarded?: number; notes?: string | null }
  | { action: "fo_standup_get"; date?: string }
  | { action: "fo_standup_save"; period: "am" | "pm"; q1?: string | null; q2?: string | null; q3?: string | null; q4?: string | null }
  | { action: "fo_team" }
  | { action: "fo_coverage" };

/** Every admin call goes through the admin-api function, which re-checks
 *  the admin list and password-based sign-in on the server. */
export async function callAdmin<T = unknown>(body: AdminAction): Promise<T> {
  return call<T>(API_URL, body);
}

export async function callBd<T = unknown>(body: BdAction): Promise<T> {
  return call<T>(BD_API_URL, body);
}

async function call<T>(url: string, body: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("SIGNED_OUT");
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (res.status === 401) throw new Error("SIGNED_OUT");
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    const e = new Error(j.error ?? `Request failed (${res.status})`) as Error & { status?: number; code?: string };
    e.status = res.status; e.code = j.code;
    throw e;
  }
  return res.json() as Promise<T>;
}

export function fmtDate(v: string | null | undefined): string {
  if (!v) return "—";
  return new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function fmtDateTime(v: string | null | undefined): string {
  if (!v) return "—";
  return new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Which kind of staff is signed in: asks admin-api first, then bd-api.
 *  Cached per page load; cleared on sign-out. */
let roleCache: Promise<"admin" | "bd" | null> | null = null;
export function getRole(): Promise<"admin" | "bd" | null> {
  if (!roleCache) {
    roleCache = (async () => {
      try { await callAdmin({ action: "whoami" }); return "admin" as const; } catch { /* not admin */ }
      try { await callBd({ action: "whoami" }); return "bd" as const; } catch { /* not bd */ }
      return null;
    })();
  }
  return roleCache;
}
export function clearRole() { roleCache = null; }

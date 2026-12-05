import { supabase } from "./supabase";

const API_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-api`;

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
  | { action: "incident_update"; incident_id: string; status?: "open" | "contained" | "closed"; board_notified?: boolean; principals_notified?: boolean };

/** Every admin call goes through the admin-api function, which re-checks
 *  the admin list and password-based sign-in on the server. */
export async function callAdmin<T = unknown>(body: AdminAction): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("SIGNED_OUT");
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (res.status === 401) throw new Error("SIGNED_OUT");
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function fmtDate(v: string | null | undefined): string {
  if (!v) return "—";
  return new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

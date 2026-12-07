// Shared labels for the BD section (migration 0100).

export const STATUS_LABEL: Record<string, string> = {
  new: "New", contacted: "Contacted", demo_booked: "Demo booked", demo_done: "Demo done",
  in_conversation: "In conversation", lost: "Lost",
  signed_up: "Signed up", on_trial: "On trial", subscribed: "Subscribed",
};
export const STATUS_ORDER = ["new", "contacted", "demo_booked", "demo_done", "in_conversation", "signed_up", "on_trial", "subscribed", "lost"];
export const MANUAL_STAGES = ["new", "contacted", "demo_booked", "demo_done", "in_conversation", "lost"];

export function statusTone(s: string): string {
  if (s === "subscribed" || s === "on_trial" || s === "signed_up") return "good";
  if (s === "lost") return "bad";
  if (s === "demo_booked" || s === "demo_done" || s === "in_conversation") return "warn";
  return "";
}

export const SOURCES: { key: string; label: string }[] = [
  { key: "cold", label: "Cold" }, { key: "referral", label: "Referral" }, { key: "whatsapp", label: "WhatsApp" },
  { key: "linkedin", label: "LinkedIn" }, { key: "mdrt_event", label: "MDRT event" }, { key: "web_form", label: "Web form" },
  { key: "other", label: "Other" },
];
export const sourceLabel = (k: string) => SOURCES.find((s) => s.key === k)?.label ?? k;

export const ACTIVITY_LABEL: Record<string, string> = {
  cold_call: "Cold call", follow_up: "Follow-up call", whatsapp_sent: "WhatsApp sent", demo_booked: "Demo booked",
  demo_done: "Demo done", objection: "Objection", lost: "Lost", note: "Note", status_change: "Status change",
};

export const OBJECTIONS = ["Pricing", "Already has a tool", "Not ready", "Tech doubt", "Wrong fit", "Lost to competitor", "Other"];
export const OUTCOMES = ["Interested", "Needs time", "Wants pricing", "Not interested"];

export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.argusfintech.advicesahi&hl=en_IN";

/** wa.me link with the ready-made app invite. Phone is in 91XXXXXXXXXX form. */
export function appInviteLink(phone: string, name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  const text = `Hi ${first}, here is the AdviceSahi app we spoke about. Download it from the Play Store and sign up with this same mobile number: ${PLAY_STORE_URL}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export const fmtPhone = (p: string | null | undefined) => {
  if (!p) return "—";
  const d = p.replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : p;
};

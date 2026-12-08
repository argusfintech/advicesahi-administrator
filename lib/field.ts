// BD field ops labels (migration 0102), mirroring _shared/bd-field.ts.
export const FO_STAGES = ["appointment_fixed", "demo_completed", "onboarded"] as const;
export const FO_STAGE_LABEL: Record<string, string> = {
  appointment_fixed: "Appointment fixed", demo_completed: "Demo completed", onboarded: "Onboarded",
};
export const FO_STAGE_TONE: Record<string, string> = { appointment_fixed: "", demo_completed: "warn", onboarded: "good" };
export const FO_OUTCOMES = [
  "Positive – progressing", "Interested – needs follow-up", "Demo scheduled",
  "Not interested right now", "No response / reschedule", "Onboarding agreed",
] as const;
export const AM_Q = [
  "What's your single most important meeting today and why?",
  "How will you clear the backlog — which branches do you chase first?",
  "Any blocker you need help with before you start?",
  "What's your commitment number for today (meetings you'll close)?",
];
export const PM_Q = [
  "What went well today?",
  "What went wrong / what slowed you down?",
  "Which branch moved a stage, and what unlocked it?",
  "Your one focus for tomorrow?",
];
export type Pace = {
  today: string; week_start: string; daily_target: number; weekly_target: number; week_done: number; today_done: number;
  expected_by_now: number; backlog: number; today_target: number; hours_left: number;
};
export type Branch = { id: string; company: string; branch: string; city: string; pincode: string; region: string; located: boolean; precise: boolean; my_stage: string | null };
export const branchLabel = (b: { company: string; branch: string; city?: string | null } | null) =>
  b ? `${b.branch}${b.city ? `, ${b.city}` : ""} · ${b.company}` : "—";

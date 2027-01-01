import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { storyPerformance } from "@/lib/social/stories";
import { whatsappPostPerformance } from "@/lib/social/whatsapp-posts";
import { networkDay, shiftDay } from "@/lib/social/performance-collect";
import { attendanceDays, readAttendanceCounts, type AttendancePerformance } from "./attendance-performance-model";

/** How the company attended people, and what its WhatsApp routines brought. Zero days means everything kept. */
export async function attendancePerformance(client: SupabaseClient, organizationId: string, days: number, now = Date.now()): Promise<AttendancePerformance> {
  const all = days === 0, today = networkDay(now), instant = (date: string) => new Date(`${date}T00:00:00-03:00`).toISOString(), length = all ? 36500 : days;
  const from = all ? "2000-01-01T00:00:00.000Z" : instant(shiftDay(today, -length)), end = new Date(now + 60_000).toISOString(), before = all ? null : instant(shiftDay(today, -length * 2));
  const count = async (start: string, until: string) => {
    const found = await client.rpc("attendance_performance", { p_org: organizationId, p_from: start, p_to: until });
    if (found.error) throw new Error("Não foi possível contar os atendimentos agora.");
    return readAttendanceCounts(found.data);
  };
  const invites = (start: string, until: string) => client.from("whatsapp_group_invites").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).eq("status", "sent").gte("sent_at", start).lt("sent_at", until);
  const leadStatus = (column: "viewed_at" | "reacted_at" | "commented_at") => client.from("whatsapp_lead_statuses").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).gte(column, from);
  const [current, previous, posts, stories, invited, viewed, reacted, commented] = await Promise.all([
    count(from, end), before ? count(before, from) : Promise.resolve(null),
    whatsappPostPerformance(client, organizationId, length, all, now).catch(() => null), storyPerformance(client, organizationId, length, all, now, "routine").catch(() => null),
    invites(from, end), leadStatus("viewed_at"), leadStatus("reacted_at"), leadStatus("commented_at"),
  ]);
  return {
    days, all, from, to: new Date(now).toISOString(), current: { ...current, days: attendanceDays(current.days, all ? null : shiftDay(today, -length), today) }, previous,
    automations: { posts: posts ? posts.byOrigin.routine : null, routines: posts?.byRoutine ?? [], stories, invited: invited.count ?? 0, leadStatus: { viewed: viewed.count ?? 0, reacted: reacted.count ?? 0, commented: commented.count ?? 0 }, groupAnswers: current.groupAnswers },
  };
}

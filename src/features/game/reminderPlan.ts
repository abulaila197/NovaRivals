import type { Reminder } from '@/lib/notify';

/**
 * Which phone reminders to plan (Yazan 2026-12-06): Sparks full, new daily quests, a reward waiting, a come-back nudge
 * after 2 days. At most ONE a day (the most useful one wins), never at night (22:00-09:00 moves to 10:00).
 * Planned again every time the app goes to the background, so they always match the player's real state.
 */
export type PlanIn = {
  now: number;
  sparks: number; max: number; refillAt?: number; refillMs: number; unlimited: boolean;
  claimable: number;
  text: { sparks: [string, string]; daily: [string, string]; ready: [string, string]; back: [string, string] };
};

const H = 3_600_000;
/** the same day at hh:mm local */
const at = (t: number, hh: number, mm = 0) => { const d = new Date(t); d.setHours(hh, mm, 0, 0); return d.getTime(); };
/** out of the night: 22:00-09:00 moves to 10:00 */
function daytime(t: number) {
  const h = new Date(t).getHours();
  if (h >= 22) return at(t + 12 * H, 10);
  if (h < 9) return at(t, 10);
  return t;
}
const dayOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

export function planReminders(p: PlanIn): Reminder[] {
  const c: (Reminder & { pri: number })[] = [];
  const add = (id: string, t: number, pri: number, [title, body]: [string, string]) => c.push({ id, at: daytime(t), title, body, pri });
  if (p.claimable > 0) add('ready', p.now + 3 * H, 0, p.text.ready);
  if (!p.unlimited && p.sparks < p.max) {
    const full = (p.refillAt ?? p.now) + (p.max - p.sparks) * p.refillMs;
    if (full - p.now >= 0.5 * H) add('sparks', full, 1, p.text.sparks);
  }
  add('daily', at(p.now + 24 * H, 10), 2, p.text.daily);
  add('back', at(p.now + 48 * H, 19), 3, p.text.back);
  // one a day: the most useful reminder of each day
  const best = new Map<string, Reminder & { pri: number }>();
  for (const r of c) {
    if (r.at <= p.now + 60_000) continue;
    const d = dayOf(r.at);
    const o = best.get(d);
    if (!o || r.pri < o.pri) best.set(d, r);
  }
  return [...best.values()].sort((a, b) => a.at - b.at).map(({ pri: _p, ...r }) => r);
}

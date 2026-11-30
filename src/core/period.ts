import { addDays, isoFrom, parts, thaiMonth, type IsoDate } from "./dates";

/** รอบ: ช่วงสรุปยาวหนึ่งเดือน เริ่มที่วันเริ่มรอบ (1–28) */
export type Period = { start: IsoDate; end: IsoDate };

export const MIN_START_DAY = 1;
export const MAX_START_DAY = 28;

export function clampStartDay(day: number): number {
  if (!Number.isInteger(day)) return 1;
  return Math.min(MAX_START_DAY, Math.max(MIN_START_DAY, day));
}

/** รอบที่มีวันที่ date อยู่ */
export function periodContaining(date: IsoDate, startDay: number): Period {
  const sd = clampStartDay(startDay);
  const { y, m, d } = parts(date);
  const start = d >= sd ? isoFrom(y, m, sd) : isoFrom(y, m - 1, sd);
  const s = parts(start);
  const nextStart = isoFrom(s.y, s.m + 1, sd);
  return { start, end: addDays(nextStart, -1) };
}

export function previousPeriod(p: Period, startDay: number): Period {
  return periodContaining(addDays(p.start, -1), startDay);
}

export function nextPeriod(p: Period, startDay: number): Period {
  return periodContaining(addDays(p.end, 1), startDay);
}

/** "1–30 พ.ย. 2569" หรือ "25 ต.ค. – 24 พ.ย. 2569" */
export function formatPeriod(p: Period): string {
  const a = parts(p.start);
  const b = parts(p.end);
  const by = b.y + 543;
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${thaiMonth(b.m)} ${by}`;
  if (a.y === b.y) return `${a.d} ${thaiMonth(a.m)} – ${b.d} ${thaiMonth(b.m)} ${by}`;
  return `${a.d} ${thaiMonth(a.m)} ${a.y + 543} – ${b.d} ${thaiMonth(b.m)} ${by}`;
}

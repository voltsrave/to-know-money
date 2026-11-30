/**
 * วันที่รายการเป็นสตริง "YYYY-MM-DD" ตามปฏิทินไทย (Asia/Bangkok, UTC+7 ไม่มี DST)
 */
export type IsoDate = string;

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

export function todayInBangkok(now: Date = new Date()): IsoDate {
  return new Date(now.getTime() + BANGKOK_OFFSET_MS).toISOString().slice(0, 10);
}

export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function parts(date: IsoDate) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}

export function isoFrom(y: number, m: number, d: number): IsoDate {
  // m เป็น 1–12 ; รองรับเดือนล้นด้วย Date.UTC
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
}

const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const TH_DAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

export function thaiMonth(m: number) {
  return TH_MONTHS[m - 1];
}

/** "2026-11-30" → "จ. 30 พ.ย." */
export function formatThaiShort(date: IsoDate): string {
  const { m, d } = parts(date);
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return `${TH_DAYS[dow]} ${d} ${thaiMonth(m)}`;
}

/** "2026-11-30" → "30 พ.ย. 2569" */
export function formatThaiLong(date: IsoDate): string {
  const { y, m, d } = parts(date);
  return `${d} ${thaiMonth(m)} ${y + 543}`;
}

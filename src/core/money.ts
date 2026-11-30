/** เงินเก็บเป็นสตางค์ (จำนวนเต็ม) เสมอ เพื่อไม่ให้ทศนิยมคลาดเคลื่อน */
export type Satang = number;

export function bahtToSatang(baht: number): Satang {
  return Math.round(baht * 100);
}

const fmt = new Intl.NumberFormat("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const fmt2 = new Intl.NumberFormat("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 2800000 → "28,000" ; 6050 → "60.5" */
export function formatBaht(satang: Satang): string {
  return fmt.format(satang / 100);
}

/** 6000 → "60.00" — ใช้ในใบเสร็จ */
export function formatBahtFixed(satang: Satang): string {
  return fmt2.format(satang / 100);
}

/** จำนวนเงินในฟอร์ม เช่น "1,500.50" → 150050 ; ไม่ถูกต้อง → null */
export function parseBahtInput(text: string): Satang | null {
  const clean = text.replace(/[,\s฿]/g, "").replace(/บาท$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const satang = bahtToSatang(Number(clean));
  return satang > 0 ? satang : null;
}

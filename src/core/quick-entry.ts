import type { Satang } from "./money";

export type Direction = "income" | "expense";

export type ParsedItem = {
  note: string | null;
  amount: Satang;
  direction: Direction;
};

export type ParseResult = {
  items: ParsedItem[];
  /** 0 = วันนี้, -1 = เมื่อวาน, -2 = เมื่อวานซืน ; null = ไม่ได้ระบุ */
  dayOffset: number | null;
  /** ข้อความท้ายที่ไม่มีจำนวนเงิน เช่น "กาแฟ" */
  leftover: string | null;
};

const MAX_AMOUNT: Satang = 100_000_000_00; // 100 ล้านบาท

/** ลักษณนาม: ตัวเลขที่ตามด้วยคำเหล่านี้เป็น "จำนวนชิ้น" ไม่ใช่จำนวนเงิน */
const CLASSIFIERS = [
  "แก้ว", "ชิ้น", "จาน", "ขวด", "อัน", "ห่อ", "ถุง", "กล่อง", "คน", "ใบ", "ลูก", "ตัว",
  "ชาม", "ที่", "แพ็ค", "แพ็ก", "คู่", "เม็ด", "ครั้ง", "เล่ม", "ลิตร", "กิโล", "กก", "โล",
  "ชั่วโมง", "ชม", "วัน", "คืน", "เดือน", "หลอด", "ซอง", "แผ่น", "ด้าม", "เครื่อง", "ไม้",
  "pcs", "x",
];

const INCOME_KEYWORDS = [
  "เงินเดือน", "เงินเข้า", "โอนเข้า", "เข้าบัญชี", "รายรับ", "โบนัส", "ขายได้", "ได้เงิน",
  "ได้รับ", "คืนเงิน", "เงินคืน", "ดอกเบี้ย", "ปันผล", "ค่าจ้าง", "ฟรีแลนซ์",
];

const DATE_WORDS: [string, number][] = [
  ["เมื่อวานซืน", -2],
  ["เมื่อวาน", -1],
  ["วันนี้", 0],
];

const MULTIPLIERS: Record<string, number> = { k: 1_000, พัน: 1_000, หมื่น: 10_000, แสน: 100_000 };

// [sign][฿]number[.dec][multiplier][บาท|฿]
const AMOUNT_RE =
  /([+-])?\s*฿?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(k|K|พัน|หมื่น|แสน)?(?:\s*(?:บาท|฿|บ\.))?/g;

function normalizeDigits(s: string) {
  return s.replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50));
}

// ชื่อที่มีตัวเลขปน เช่น "7-11" ไม่ใช่จำนวนเงิน: ซ่อนไว้ก่อนแยก แล้วคืนตอนทำรายละเอียด
const PROTECT_RE = /\d+[-/]\d+/g;
const P_OPEN = "\uE000";
const P_CLOSE = "\uE001";

function protect(s: string, store: string[]) {
  return s.replace(PROTECT_RE, (m) => `${P_OPEN}${store.push(m) - 1}${P_CLOSE}`.replace(/\d/g, (d) => String.fromCharCode(0xe010 + Number(d))));
}

function unprotect(s: string, store: string[]) {
  return s.replace(/\uE000([\uE010-\uE019]+)\uE001/g, (_, idx: string) =>
    store[Number([...idx].map((c) => c.charCodeAt(0) - 0xe010).join(""))] ?? "",
  );
}

function cleanNote(raw: string, store: string[] = []): { note: string | null; sign: "+" | "-" | null } {
  let s = unprotect(raw, store).trim().replace(/^[,;/|•·]+|[,;/|•·]+$/g, "").trim();
  s = s.replace(/^และ\s*/, "").trim();
  let sign: "+" | "-" | null = null;
  const m = s.match(/^([+-])\s*/);
  if (m) {
    sign = m[1] as "+" | "-";
    s = s.slice(m[0].length).trim();
  }
  return { note: s.length ? s : null, sign };
}

export function isIncomeText(note: string | null): boolean {
  if (!note) return false;
  return INCOME_KEYWORDS.some((k) => note.includes(k));
}

function followedByClassifier(rest: string): boolean {
  const t = rest.replace(/^\s+/, "").toLowerCase();
  return CLASSIFIERS.some((c) => t.startsWith(c));
}

/**
 * จดด่วน: แยกข้อความเป็นรายการ ตัวเลขตัวสุดท้ายของแต่ละรายการคือจำนวนเงิน
 * "ข้าวมันไก่ 60 กาแฟ 55" → 2 รายการ ; "กาแฟ 2 แก้ว 110" → 1 รายการ 110 บาท
 */
export function parseQuickEntry(input: string, defaultDirection: Direction = "expense"): ParseResult {
  let text = normalizeDigits(input);
  let dayOffset: number | null = null;
  for (const [word, offset] of DATE_WORDS) {
    if (text.includes(word)) {
      if (dayOffset === null) dayOffset = offset;
      text = text.split(word).join(" ");
    }
  }

  const store: string[] = [];
  text = protect(text, store);

  const items: ParsedItem[] = [];
  let leftover: string[] = [];

  for (const line of text.split(/\n+/)) {
    let pending = "";
    let cursor = 0;
    AMOUNT_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = AMOUNT_RE.exec(line))) {
      const before = line.slice(cursor, m.index);
      const after = line.slice(m.index + m[0].length);
      // ตัวเลขที่ติดกับคำ เช่น "ข้าว2" ยังนับเป็นตัวเลขได้ แต่ถ้าตามด้วยลักษณนาม ให้เป็นส่วนของรายละเอียด
      if (!m[4] && followedByClassifier(after)) {
        pending += before + m[0];
        cursor = m.index + m[0].length;
        continue;
      }
      const [, numSign, intPart, decPart, mult] = m;
      let baht = Number(intPart.replace(/,/g, "") + (decPart ? `.${decPart}` : ""));
      if (mult) baht *= MULTIPLIERS[mult.toLowerCase()] ?? 1;
      const amount = Math.round(baht * 100);
      const { note, sign: textSign } = cleanNote(pending + before, store);
      pending = "";
      cursor = m.index + m[0].length;
      if (!(amount > 0) || amount > MAX_AMOUNT) {
        leftover.push(m[0].trim());
        continue;
      }
      const sign = numSign ?? textSign;
      const direction: Direction =
        sign === "+" ? "income" : sign === "-" ? "expense" : isIncomeText(note) ? "income" : defaultDirection;
      items.push({ note, amount, direction });
    }
    const rest = cleanNote(pending + line.slice(cursor), store).note;
    if (rest) leftover.push(rest);
  }

  leftover = leftover.filter(Boolean);
  return { items, dayOffset, leftover: leftover.length ? leftover.join(" ") : null };
}

/** คำที่ใช้จับคู่กับคำจำหมวด: ตัดตัวเลขและลักษณนามออก */
export function hintKey(note: string): string {
  return normalizeDigits(note)
    .toLowerCase()
    .replace(/\d+(?:[.,]\d+)*\s*/g, " ")
    .replace(new RegExp(`\\s(${CLASSIFIERS.join("|")})(?=\\s|$)`, "g"), " ")
    .replace(/\s+/g, " ")
    .trim();
}

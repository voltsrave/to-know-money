import { describe, expect, it } from "vitest";
import { hintKey, parseQuickEntry } from "./quick-entry";

const items = (s: string) => parseQuickEntry(s).items;

describe("parseQuickEntry", () => {
  it("แยกหลายรายการในบรรทัดเดียว", () => {
    expect(items("ข้าวมันไก่ 60 กาแฟ 55")).toEqual([
      { note: "ข้าวมันไก่", amount: 6000, direction: "expense" },
      { note: "กาแฟ", amount: 5500, direction: "expense" },
    ]);
  });

  it("ตัวเลขที่ตามด้วยลักษณนามเป็นจำนวนชิ้น ไม่ใช่เงิน", () => {
    expect(items("กาแฟ 2 แก้ว 110")).toEqual([{ note: "กาแฟ 2 แก้ว", amount: 11000, direction: "expense" }]);
  });

  it("รองรับจุลภาค ทศนิยม k พัน หมื่น และคำว่าบาท", () => {
    expect(items("ค่าเช่า 4,500").map((i) => i.amount)).toEqual([450000]);
    expect(items("ชานม 60.50").map((i) => i.amount)).toEqual([6050]);
    expect(items("โทรศัพท์ 1.5k").map((i) => i.amount)).toEqual([150000]);
    expect(items("ทอง 2พัน").map((i) => i.amount)).toEqual([200000]);
    expect(items("ประกัน 3 หมื่น").map((i) => i.amount)).toEqual([3000000]);
    expect(items("ส้มตำ 50 บาท ไก่ย่าง 80บาท").map((i) => i.amount)).toEqual([5000, 8000]);
  });

  it("ตัวเลขติดกับคำได้", () => {
    expect(items("ข้าว60กาแฟ55")).toEqual([
      { note: "ข้าว", amount: 6000, direction: "expense" },
      { note: "กาแฟ", amount: 5500, direction: "expense" },
    ]);
  });

  it("ชื่ออย่าง 7-11 ไม่ถูกตีเป็นจำนวนเงิน", () => {
    expect(items("7-11 85")).toEqual([{ note: "7-11", amount: 8500, direction: "expense" }]);
  });

  it("รายรับจากคำสำคัญหรือเครื่องหมาย +", () => {
    expect(items("เงินเดือนเข้า 28,000")).toEqual([{ note: "เงินเดือนเข้า", amount: 2800000, direction: "income" }]);
    expect(items("+ ขายของ 500")[0].direction).toBe("income");
    expect(items("ขายของ +500")[0].direction).toBe("income");
  });

  it("ทิศทางตั้งต้นเปลี่ยนได้ แต่ - บังคับเป็นรายจ่าย", () => {
    expect(parseQuickEntry("ขายของ 500", "income").items[0].direction).toBe("income");
    expect(parseQuickEntry("- ค่าส่ง 40", "income").items[0].direction).toBe("expense");
  });

  it("มีแค่ตัวเลข รายละเอียดเป็น null", () => {
    expect(items("60")).toEqual([{ note: null, amount: 6000, direction: "expense" }]);
  });

  it("คำบอกวัน", () => {
    expect(parseQuickEntry("เมื่อวานค่าแท็กซี่ 120")).toEqual({
      items: [{ note: "ค่าแท็กซี่", amount: 12000, direction: "expense" }],
      dayOffset: -1,
      leftover: null,
    });
    expect(parseQuickEntry("เมื่อวานซืน ข้าว 50").dayOffset).toBe(-2);
    expect(parseQuickEntry("ข้าว 50").dayOffset).toBeNull();
  });

  it("ข้อความที่ไม่มีจำนวนเงินเหลือเป็น leftover", () => {
    expect(parseQuickEntry("ข้าว 50 กาแฟ")).toEqual({
      items: [{ note: "ข้าว", amount: 5000, direction: "expense" }],
      dayOffset: null,
      leftover: "กาแฟ",
    });
    expect(parseQuickEntry("สวัสดี").items).toEqual([]);
  });

  it("แยกบรรทัดและเลขไทย", () => {
    expect(items("ข้าว ๖๐\nน้ำ 10").map((i) => i.amount)).toEqual([6000, 1000]);
  });

  it("ไม่รับ 0", () => {
    expect(parseQuickEntry("ข้าว 0").items).toEqual([]);
  });
});

describe("hintKey", () => {
  it("ตัดตัวเลขและลักษณนาม", () => {
    expect(hintKey("กาแฟ 2 แก้ว")).toBe("กาแฟ");
    expect(hintKey("  ชาไข่มุก ")).toBe("ชาไข่มุก");
  });
});

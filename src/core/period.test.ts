import { describe, expect, it } from "vitest";
import { formatPeriod, nextPeriod, periodContaining, previousPeriod } from "./period";
import { todayInBangkok } from "./dates";

describe("period", () => {
  it("เดือนปฏิทิน", () => {
    expect(periodContaining("2026-11-30", 1)).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(periodContaining("2027-02-10", 1)).toEqual({ start: "2027-02-01", end: "2027-02-28" });
  });

  it("รอบเงินเดือนวันที่ 25", () => {
    expect(periodContaining("2026-11-30", 25)).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(periodContaining("2026-11-24", 25)).toEqual({ start: "2026-10-25", end: "2026-11-24" });
    expect(periodContaining("2027-01-05", 25)).toEqual({ start: "2026-12-25", end: "2027-01-24" });
  });

  it("รอบก่อนและถัดไป", () => {
    const p = periodContaining("2026-11-30", 25);
    expect(previousPeriod(p, 25)).toEqual({ start: "2026-10-25", end: "2026-11-24" });
    expect(nextPeriod(p, 25)).toEqual({ start: "2026-12-25", end: "2027-01-24" });
  });

  it("ป้ายรอบภาษาไทย", () => {
    expect(formatPeriod({ start: "2026-11-01", end: "2026-11-30" })).toBe("1–30 พ.ย. 2569");
    expect(formatPeriod({ start: "2026-10-25", end: "2026-11-24" })).toBe("25 ต.ค. – 24 พ.ย. 2569");
    expect(formatPeriod({ start: "2026-12-25", end: "2027-01-24" })).toBe("25 ธ.ค. 2569 – 24 ม.ค. 2570");
  });

  it("วันนี้ตามเวลาไทย", () => {
    expect(todayInBangkok(new Date("2026-11-30T16:59:00Z"))).toBe("2026-11-30");
    expect(todayInBangkok(new Date("2026-11-30T17:00:00Z"))).toBe("2026-12-01");
  });
});

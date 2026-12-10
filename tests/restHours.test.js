import { describe, it, expect } from "vitest";
import { isOpenDuringSelectedTime } from "../src/components/restHours.jsx";

// 2026-12-11 is a Friday. Use explicit dates so the day of week is fixed.
const at = (day, hour, minute = 0) =>
  new Date(2026, 11, day, hour, minute); // December 2026: 11=Fri, 12=Sat
const FRIDAY = [{ day: 5, start: "1100", end: "2200" }];

describe("isOpenDuringSelectedTime", () => {
  it("is open inside the range", () => {
    expect(isOpenDuringSelectedTime(FRIDAY, at(11, 12))).toBe(true);
    expect(isOpenDuringSelectedTime(FRIDAY, at(11, 21, 59))).toBe(true);
  });

  it("is open exactly at the opening time (inclusive)", () => {
    expect(isOpenDuringSelectedTime(FRIDAY, at(11, 11))).toBe(true);
  });

  it("is closed exactly at the closing time (exclusive)", () => {
    expect(isOpenDuringSelectedTime(FRIDAY, at(11, 22))).toBe(false);
  });

  it("is closed before opening", () => {
    expect(isOpenDuringSelectedTime(FRIDAY, at(11, 10, 59))).toBe(false);
  });

  it("is closed on a day with no hours", () => {
    expect(isOpenDuringSelectedTime(FRIDAY, at(12, 12))).toBe(false); // Saturday
  });

  it("handles multiple ranges on one day (lunch + dinner gap)", () => {
    const hours = [
      { day: 5, start: "1100", end: "1400" },
      { day: 5, start: "1700", end: "2200" },
    ];
    expect(isOpenDuringSelectedTime(hours, at(11, 12))).toBe(true);
    expect(isOpenDuringSelectedTime(hours, at(11, 15))).toBe(false);
    expect(isOpenDuringSelectedTime(hours, at(11, 18))).toBe(true);
  });

  it("handles overnight ranges on their own day (evening only)", () => {
    const hours = [{ day: 5, start: "1100", end: "0200" }];
    expect(isOpenDuringSelectedTime(hours, at(11, 12))).toBe(true);
    expect(isOpenDuringSelectedTime(hours, at(11, 23, 30))).toBe(true);
    // Friday 01:00 belongs to Thursday's overnight range, not Friday's.
    expect(isOpenDuringSelectedTime(hours, at(11, 1))).toBe(false);
  });

  it("handles an overnight range spilling past midnight into the next day", () => {
    const hours = [{ day: 5, start: "1100", end: "0200" }];
    expect(isOpenDuringSelectedTime(hours, at(12, 1))).toBe(true); // Sat 01:00
    expect(isOpenDuringSelectedTime(hours, at(12, 1, 59))).toBe(true);
    expect(isOpenDuringSelectedTime(hours, at(12, 2))).toBe(false); // Sat 02:00
    expect(isOpenDuringSelectedTime(hours, at(12, 3))).toBe(false);
  });

  it('treats "2400" end as open until end of day', () => {
    const hours = [{ day: 5, start: "0000", end: "2400" }];
    expect(isOpenDuringSelectedTime(hours, at(11, 0))).toBe(true);
    expect(isOpenDuringSelectedTime(hours, at(11, 23, 59))).toBe(true);
  });

  it("returns false for invalid inputs", () => {
    expect(isOpenDuringSelectedTime(null, at(11, 12))).toBe(false);
    expect(isOpenDuringSelectedTime([], at(11, 12))).toBe(false);
    expect(isOpenDuringSelectedTime(FRIDAY, null)).toBe(false);
    expect(isOpenDuringSelectedTime(FRIDAY, new Date("invalid"))).toBe(false);
    expect(isOpenDuringSelectedTime(FRIDAY, "12:00")).toBe(false);
  });
});

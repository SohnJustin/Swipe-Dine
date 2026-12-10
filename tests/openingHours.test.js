import { describe, it, expect } from "vitest";
import { parseOpeningHours } from "../src/components/openingHours.js";

describe("parseOpeningHours", () => {
  it("parses a weekday range", () => {
    const hours = parseOpeningHours("Mo-Fr 11:00-22:00");
    expect(hours).toHaveLength(5);
    expect(hours[0]).toEqual({ day: 1, start: "1100", end: "2200" });
    expect(hours[4]).toEqual({ day: 5, start: "1100", end: "2200" });
  });

  it("parses a full-week range with JS day numbering (0 = Sunday)", () => {
    const hours = parseOpeningHours("Mo-Su 07:00-22:00");
    expect(hours).toHaveLength(7);
    expect(hours.map((h) => h.day).sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(hours.every((h) => h.start === "0700" && h.end === "2200")).toBe(
      true
    );
  });

  it('parses "24/7" as every day 00:00-24:00', () => {
    const hours = parseOpeningHours("24/7");
    expect(hours).toHaveLength(7);
    expect(hours.every((h) => h.start === "0000" && h.end === "2400")).toBe(
      true
    );
  });

  it("parses multiple ranges on one day (lunch + dinner)", () => {
    const hours = parseOpeningHours("Mo 11:00-14:00, 17:00-22:00");
    expect(hours).toEqual([
      { day: 1, start: "1100", end: "1400" },
      { day: 1, start: "1700", end: "2200" },
    ]);
  });

  it("parses mixed rules and skips off days", () => {
    const hours = parseOpeningHours("Mo-Fr 11:00-22:00; Sa 10:00-23:00; Su off");
    expect(hours).toHaveLength(6);
    expect(hours.find((h) => h.day === 6)).toEqual({
      day: 6,
      start: "1000",
      end: "2300",
    });
    expect(hours.find((h) => h.day === 0)).toBeUndefined();
  });

  it("keeps overnight ranges as-is (end before start)", () => {
    const hours = parseOpeningHours("Mo 11:00-02:00");
    expect(hours).toEqual([{ day: 1, start: "1100", end: "0200" }]);
  });

  it("skips public-holiday rules", () => {
    const hours = parseOpeningHours("PH off; Mo-Fr 11:00-22:00");
    expect(hours).toHaveLength(5);
  });

  it("parses a day list", () => {
    const hours = parseOpeningHours("Mo,We,Fr 09:00-17:00");
    expect(hours.map((h) => h.day)).toEqual([1, 3, 5]);
  });

  it("returns null for missing, empty, or unparsable input", () => {
    expect(parseOpeningHours(null)).toBeNull();
    expect(parseOpeningHours("")).toBeNull();
    expect(parseOpeningHours("gibberish")).toBeNull();
    expect(parseOpeningHours("Mo-Fr off")).toBeNull();
  });

  it('keeps "24:00" as end "2400"', () => {
    const hours = parseOpeningHours("Mo-Su 11:30-24:00");
    expect(hours).toHaveLength(7);
    expect(hours.every((h) => h.end === "2400")).toBe(true);
  });
});

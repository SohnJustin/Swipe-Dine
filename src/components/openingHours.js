/**
 * openingHours.js
 *
 * Parses OpenStreetMap `opening_hours` strings into the hours shape this app
 * already consumes: an array of { day, start, end } where
 *   - day follows JavaScript Date.getDay() (0 = Sunday ... 6 = Saturday)
 *   - start / end are "HHMM" strings, e.g. "1100" for 11:00.
 *
 * This is the app's canonical hours shape. Any future live provider
 * (e.g. Google Places) must map its hours into this same shape.
 *
 * Rules handled: day ranges (Mo-Fr), day lists (Mo,We,Fr), single days,
 * "24/7", multiple time ranges per day ("11:00-14:00, 17:00-22:00"),
 * overnight ranges ("11:00-02:00", kept as-is for isOpenDuringSelectedTime),
 * "off" days and "PH" rules (skipped). Rules the parser cannot understand
 * are skipped; if nothing parses, the function returns null (hours unknown),
 * which the provider treats as "include in time-filtered results".
 */

const DAY_INDEX = { Su: 0, Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6 };

function expandDays(spec) {
  // spec like "Mo", "Mo-Fr", "Mo,We,Fr", "Mo-Su"
  const days = [];
  for (const part of spec.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const range = trimmed.split("-").map((d) => d.trim());
    if (range.length === 1) {
      if (DAY_INDEX[range[0]] === undefined) return null;
      days.push(DAY_INDEX[range[0]]);
    } else if (range.length === 2) {
      const start = DAY_INDEX[range[0]];
      const end = DAY_INDEX[range[1]];
      if (start === undefined || end === undefined) return null;
      // Walk forward from start to end (wrapping past Saturday if needed).
      let d = start;
      for (;;) {
        days.push(d);
        if (d === end) break;
        d = (d + 1) % 7;
      }
    } else {
      return null;
    }
  }
  return days;
}

function toHHMM(time) {
  // "11:00" -> "1100"; "24:00" -> "2400" (end of day).
  const m = time.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  if (hh > 24 || mm > 59 || (hh === 24 && mm !== 0)) return null;
  return String(hh).padStart(2, "0") + String(mm).padStart(2, "0");
}

export function parseOpeningHours(value) {
  if (!value || typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;

  if (/^24\/7$/i.test(text)) {
    return Array.from({ length: 7 }, (_, day) => ({
      day,
      start: "0000",
      end: "2400",
    }));
  }

  const results = [];
  // Rules are separated by ';'. Times never contain ';', so this is safe.
  for (const rawRule of text.split(";")) {
    const rule = rawRule.trim();
    if (!rule) continue;
    // Public-holiday rules ("PH off", "PH 10:00-14:00") are skipped.
    if (/^PH\b/i.test(rule)) continue;

    // Split the day spec from the time part: "Mo-Fr 11:00-22:00".
    const match = rule.match(
      /^([A-Za-z]{2}(?:\s*[-,]\s*[A-Za-z]{2})*)\s+(.+)$/
    );
    if (!match) continue;
    const days = expandDays(match[1]);
    const rest = match[2].trim();
    if (!days || days.length === 0) continue;
    if (/^off$/i.test(rest)) continue; // closed those days

    // One or more "HH:MM-HH:MM" ranges, comma separated.
    for (const rangePart of rest.split(",")) {
      const range = rangePart.trim().match(/^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/);
      if (!range) continue;
      const start = toHHMM(range[1]);
      const end = toHHMM(range[2]);
      if (!start || !end) continue;
      for (const day of days) {
        results.push({ day, start, end });
      }
    }
  }

  return results.length > 0 ? results : null;
}

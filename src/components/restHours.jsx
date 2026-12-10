/**
 * Checks if a restaurant is open based on the operating hours and a specific time.
 * @param {Array} operatingHours - An array of { day, start, end } entries.
 *   day follows Date.getDay() (0 = Sunday). start/end are "HHMM" strings.
 *   A day may have several entries (e.g. lunch + dinner service).
 * @param {Date} selectedTime - The time selected by the user.
 * @returns {boolean} - True if the restaurant is open at the selected time, false otherwise.
 *
 * Overnight ranges (end <= start, e.g. 11:00-02:00) count as open from the
 * start time until midnight AND from midnight until the end time — including
 * the spill into the next day, so a Friday 11:00-02:00 range also covers
 * Saturday 00:00-02:00. "2400" as an end means open until end of day.
 */
export const isOpenDuringSelectedTime = (operatingHours, selectedTime) => {
  if (
    !operatingHours ||
    !selectedTime ||
    !(selectedTime instanceof Date) ||
    isNaN(selectedTime.getTime())
  ) {
    console.error("Invalid operating hours or selectedTime", {
      operatingHours,
      selectedTime,
    });
    return false;
  }

  const dayOfWeek = selectedTime.getDay();
  const selectedMinutes =
    selectedTime.getHours() * 60 + selectedTime.getMinutes();

  const toMinutes = (hhmm) =>
    parseInt(hhmm.substr(0, 2), 10) * 60 + parseInt(hhmm.substr(2), 10);

  const rangeCoversToday = (range) => {
    const openMinutes = toMinutes(range.start);
    const closeMinutes = toMinutes(range.end);
    if (closeMinutes > openMinutes) {
      return selectedMinutes >= openMinutes && selectedMinutes < closeMinutes;
    }
    // Overnight range: on its own day it only covers from `start` to
    // midnight. The 00:00-`end` part belongs to the NEXT day and is
    // handled by the yesterday-spill check below.
    return selectedMinutes >= openMinutes;
  };

  // Today's ranges (any of them may match).
  const hoursToday = operatingHours.filter((hour) => hour.day === dayOfWeek);
  if (hoursToday.some(rangeCoversToday)) return true;

  // Yesterday's overnight ranges spilling past midnight into today.
  const yesterday = (dayOfWeek + 6) % 7;
  const hoursYesterday = operatingHours.filter(
    (hour) => hour.day === yesterday
  );
  for (const range of hoursYesterday) {
    const openMinutes = toMinutes(range.start);
    const closeMinutes = toMinutes(range.end);
    if (closeMinutes <= openMinutes && selectedMinutes < closeMinutes) {
      return true;
    }
  }

  return false;
};

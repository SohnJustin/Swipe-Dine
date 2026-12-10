/**
 * demo-deck-check.mjs
 *
 * Headless smoke check: exercises the exact data path HomeScreen uses
 * (getRestaurantFromYelp + fetchAndFilterRestaurantsByTime) and prints
 * what the swipe deck would show for each demo city. Not a test — run it
 * to eyeball the deck contents after re-seeding:
 *
 *   bun run scripts/demo-deck-check.mjs
 */
import {
  getRestaurantFromYelp,
  fetchAndFilterRestaurantsByTime,
} from "../src/components/restaurantProvider.js";

const CITIES = ["Buena Park", "Fullerton", "Irvine", "Los Angeles"];
const FRIDAY_NOON = new Date(2026, 11, 11, 12, 0); // a Friday at 12:00

for (const city of CITIES) {
  const all = await getRestaurantFromYelp(city);
  const open = await fetchAndFilterRestaurantsByTime(city, FRIDAY_NOON);
  console.log(`\n${city}: ${all.length} restaurants, ${open.length} open Fri 12:00`);
  for (const r of open.slice(0, 5)) {
    const cats = r.categories.map((c) => c.title).join(", ");
    console.log(`  - ${r.name} (${cats}) — ${r.location.address1 || "no address"}`);
  }
  if (open.length > 5) console.log(`  ... and ${open.length - 5} more`);
}

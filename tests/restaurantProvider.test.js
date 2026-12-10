import { describe, it, expect } from "vitest";
import {
  getRestaurantFromYelp,
  getBusinessDetails,
  fetchAndFilterRestaurantsByTime,
  RESTAURANT_PROVIDER,
} from "../src/components/restaurantProvider.js";
import { isOpenDuringSelectedTime } from "../src/components/restHours.jsx";
import seedData from "../src/data/restaurants.seed.json";

const DEMO_CITIES = ["Buena Park", "Fullerton", "Irvine", "Los Angeles"];

describe("seeded restaurant provider", () => {
  it("is the seeded provider (not Yelp)", () => {
    expect(RESTAURANT_PROVIDER).toBe("seeded");
  });

  it("returns 20 restaurants per demo city with the card shape", async () => {
    for (const city of DEMO_CITIES) {
      const restaurants = await getRestaurantFromYelp(city);
      expect(restaurants).toHaveLength(20);
      for (const r of restaurants) {
        expect(typeof r.id).toBe("string");
        expect(typeof r.name).toBe("string");
        expect(r.name.length).toBeGreaterThan(0);
        expect(Array.isArray(r.categories)).toBe(true);
        expect(
          r.categories.every(
            (c) => typeof c.title === "string" && c.title.length > 0
          )
        ).toBe(true);
        expect(typeof r.coordinates.latitude).toBe("number");
        expect(typeof r.coordinates.longitude).toBe("number");
        expect(r.coordinates.latitude).toBeGreaterThan(-90);
        expect(r.coordinates.latitude).toBeLessThan(90);
        expect(r.is_closed).toBe(false);
        expect(typeof r.image_url).toBe("string");
        // Hours are either parsed entries or null (unknown) — never absent.
        expect("hours" in r).toBe(true);
        if (r.hours) {
          for (const h of r.hours) {
            expect(h.day).toBeGreaterThanOrEqual(0);
            expect(h.day).toBeLessThanOrEqual(6);
            expect(h.start).toMatch(/^\d{4}$/);
            expect(h.end).toMatch(/^\d{4}$/);
          }
        }
      }
    }
  });

  it("normalizes city names from geocoding and autocomplete", async () => {
    // fetchLocation returns "Buena Park"; autocomplete returns "Buena Park, CA, USA".
    expect(await getRestaurantFromYelp("Buena Park, CA, USA")).toHaveLength(20);
    expect(await getRestaurantFromYelp("buena park")).toHaveLength(20);
    expect(await getRestaurantFromYelp("  Fullerton ")).toHaveLength(20);
    expect(await getRestaurantFromYelp("LA")).toHaveLength(20);
  });

  it("returns an empty list for a city with no seed data", async () => {
    expect(await getRestaurantFromYelp("Springfield")).toEqual([]);
    expect(await getRestaurantFromYelp("")).toEqual([]);
    expect(
      await fetchAndFilterRestaurantsByTime(
        "Springfield",
        new Date(2026, 11, 11, 12)
      )
    ).toEqual([]);
  });

  it("time filter keeps only open-or-unknown-hours restaurants", async () => {
    // Friday noon: lunch service should be open for many places.
    const noon = new Date(2026, 11, 11, 12, 0); // Friday 12:00
    const open = await fetchAndFilterRestaurantsByTime("Buena Park", noon);
    expect(open.length).toBeGreaterThan(0);
    expect(open.length).toBeLessThanOrEqual(20);
    for (const r of open) {
      if (r.hours) {
        expect(isOpenDuringSelectedTime(r.hours, noon)).toBe(true);
      }
    }
    // Every restaurant with hours that IS open at noon must be present.
    const all = await getRestaurantFromYelp("Buena Park");
    for (const r of all) {
      if (r.hours && isOpenDuringSelectedTime(r.hours, noon)) {
        expect(open.map((o) => o.id)).toContain(r.id);
      }
    }
  });

  it("time filter excludes closed restaurants at 3am", async () => {
    const night = new Date(2026, 11, 11, 3, 0); // Friday 03:00
    const all = await getRestaurantFromYelp("Buena Park");
    const open = await fetchAndFilterRestaurantsByTime("Buena Park", night);
    // Strictly fewer than the full list: the filter actually filtered.
    expect(open.length).toBeLessThan(all.length);
    // Nothing returned may be provably closed at 3am.
    for (const r of open) {
      if (r.hours) {
        expect(isOpenDuringSelectedTime(r.hours, night)).toBe(true);
      }
    }
    // Restaurants with unknown hours are included (cannot prove closed).
    const unknownHours = all.filter((r) => !r.hours);
    expect(unknownHours.length).toBeGreaterThan(0);
    for (const r of unknownHours) {
      expect(open.map((o) => o.id)).toContain(r.id);
    }
  });

  it("getBusinessDetails returns the seeded record (no N+1 fetch)", async () => {
    const all = await getRestaurantFromYelp("Irvine");
    const first = all[0];
    const details = await getBusinessDetails(first.id);
    expect(details).toEqual(first);
    expect(details.hours).toEqual(first.hours);
    expect(await getBusinessDetails("osm-node-does-not-exist")).toBeNull();
  });

  it("invents no ratings, review counts, or prices", async () => {
    for (const city of DEMO_CITIES) {
      const restaurants = await getRestaurantFromYelp(city);
      for (const r of restaurants) {
        expect(r.rating).toBeUndefined();
        expect(r.review_count).toBeUndefined();
        expect(r.price).toBeUndefined();
      }
    }
  });

  it("uses illustrative stock photos, not per-restaurant photos", async () => {
    for (const city of DEMO_CITIES) {
      const restaurants = await getRestaurantFromYelp(city);
      for (const r of restaurants) {
        expect(r.image_url.startsWith("https://images.unsplash.com/photo-")).toBe(
          true
        );
      }
    }
    expect(seedData.photo_note).toMatch(/ILLUSTRATIVE/i);
  });

  it("seed data is real OpenStreetMap data under ODbL", () => {
    expect(seedData.source).toMatch(/OpenStreetMap/);
    expect(seedData.license).toMatch(/ODbL/);
    expect(Object.keys(seedData.cities).sort()).toEqual(
      [...DEMO_CITIES].sort()
    );
  });
});

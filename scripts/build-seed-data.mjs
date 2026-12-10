#!/usr/bin/env node
/**
 * build-seed-data.mjs
 *
 * One-time seeding: pulls real restaurants for the demo cities from
 * OpenStreetMap (Overpass API) and writes the bundled dataset the seeded
 * provider reads: src/data/restaurants.seed.json.
 *
 * Run:  node scripts/build-seed-data.mjs
 * (or:  bun run scripts/build-seed-data.mjs)
 *
 * The committed JSON is the artifact; this script is kept so the dataset
 * can be refreshed. Data is (c) OpenStreetMap contributors, ODbL — see
 * the `source`/`license` fields in the output and README.md.
 *
 * Overpass mirror used: the VK Maps instance, because the sandbox egress
 * IP is banned from overpass-api.de and the other public mirrors were
 * down or unreachable when this was built (see README.md).
 */

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseOpeningHours } from "../src/components/openingHours.js";

const OVERPASS_URL = "https://maps.mail.ru/osm/tools/overpass/api/interpreter";

const CITIES = [
  { name: "Buena Park", lat: 33.8675, lon: -117.9981, radius: 6000 },
  { name: "Fullerton", lat: 33.8704, lon: -117.9242, radius: 6000 },
  { name: "Irvine", lat: 33.6846, lon: -117.8265, radius: 8000 },
  { name: "Los Angeles", lat: 34.0522, lon: -118.2437, radius: 8000 },
];

const PER_CITY = 20;

// Generic food photos (Unsplash CDN). These are ILLUSTRATIVE stock photos,
// not photos of the listed restaurants — the card labels them as such.
// See README.md ("Seeded data: photos") for the reasoning.
const PHOTOS = [
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4",
  "https://images.unsplash.com/photo-1414235077428-338989a2e8c0",
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836",
  "https://images.unsplash.com/photo-1476224203421-9ac39bcb3327",
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38",
  "https://images.unsplash.com/photo-1568901346375-23c9450c58cd",
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c",
  "https://images.unsplash.com/photo-1555396273-367ea4eb4db5",
  "https://images.unsplash.com/photo-1512058564366-18510be2db19",
  "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b",
  "https://images.unsplash.com/photo-1467003909585-2f8a72700288",
  "https://images.unsplash.com/photo-1544025162-d76694265947",
];

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function titleCase(word) {
  return word
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join("-");
}

function categoriesFromCuisine(cuisine) {
  if (!cuisine || typeof cuisine !== "string") return [{ title: "Restaurant" }];
  const titles = cuisine
    .split(/[;,]/)
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) =>
      c
        .split(/\s+/)
        .map((w) => titleCase(w.toLowerCase()))
        .join(" ")
    );
  return titles.length > 0
    ? titles.map((title) => ({ title }))
    : [{ title: "Restaurant" }];
}

function addressFromTags(tags) {
  const parts = [tags["addr:housenumber"], tags["addr:street"]]
    .filter(Boolean)
    .join(" ");
  return parts || "";
}

async function fetchCity(city, attempts = 3) {
  const query = `[out:json][timeout:60];nwr["amenity"="restaurant"]["name"](around:${city.radius},${city.lat},${city.lon});out center 50;`;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120_000);
    try {
      const res = await fetch(OVERPASS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(query),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === attempts) throw err;
      console.log(`  retry ${attempt}/${attempts - 1} after ${err.message}...`);
      await new Promise((resolve) => setTimeout(resolve, 5000 * attempt));
    } finally {
      clearTimeout(timer);
    }
  }
}

function normalize(city, elements) {
  const seen = new Set();
  const scored = [];
  for (const el of elements) {
    const tags = el.tags || {};
    const name = (tags.name || "").trim();
    if (!name) continue;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat === undefined || lon === undefined) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const hours = parseOpeningHours(tags.opening_hours);
    const address1 = addressFromTags(tags);
    const score =
      (hours ? 2 : 0) + (tags.cuisine ? 1 : 0) + (address1 ? 1 : 0);
    scored.push({
      score,
      distanceKm: haversineKm(city.lat, city.lon, lat, lon),
      restaurant: {
        id: `osm-${el.type}-${el.id}`,
        name,
        categories: categoriesFromCuisine(tags.cuisine),
        is_closed: false,
        location: { address1 },
        coordinates: { latitude: lat, longitude: lon },
        hours, // null = hours unknown; provider includes it in time-filtered results
        city: city.name,
      },
    });
  }
  scored.sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm);
  return scored.slice(0, PER_CITY).map((entry, i) => ({
    ...entry.restaurant,
    // Illustrative stock photo (not a photo of this restaurant).
    image_url: `${PHOTOS[i % PHOTOS.length]}?auto=format&fit=crop&w=800&q=60`,
  }));
}

async function main() {
  const out = {
    source: "OpenStreetMap contributors (Overpass API)",
    license: "ODbL — https://www.openstreetmap.org/copyright",
    generated: new Date().toISOString().slice(0, 10),
    photo_note:
      "image_url values are generic Unsplash food photos, used as ILLUSTRATIVE images only — they are not photos of the listed restaurants. The card labels them as illustrative. No ratings, review counts, or prices are included because OpenStreetMap does not provide them; the card shows cuisine, address, and hours instead.",
    cities: {},
  };
  for (const city of CITIES) {
    process.stdout.write(`Fetching ${city.name}... `);
    const data = await fetchCity(city);
    const restaurants = normalize(city, data.elements || []);
    const withHours = restaurants.filter((r) => r.hours).length;
    console.log(
      `${restaurants.length} kept (${withHours} with hours) from ${(data.elements || []).length} returned`
    );
    out.cities[city.name] = restaurants;
    // Be polite to the public instance between queries.
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const target = join(root, "src", "data", "restaurants.seed.json");
  writeFileSync(target, JSON.stringify(out, null, 2) + "\n");
  console.log(`Wrote ${target}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

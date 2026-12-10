/**
 * restaurantProvider.js — the app's restaurant data layer.
 *
 * WHY THIS EXISTS (the pivot): Swipe-Dine used to fetch restaurants from
 * the Yelp Fusion API, but Yelp ended its free tier — the API is now
 * $229/month with only a 30-day evaluation trial, so the swipe deck could
 * no longer load anything. Instead of paying for a demo app, the data
 * layer was decoupled behind this provider interface: the app keeps
 * calling the same functions, but they now read a bundled dataset of
 * real restaurants (OpenStreetMap, ODbL) instead of the network.
 *
 * The live Yelp implementation is kept in getRestaurantfromYelp.jsx,
 * marked disabled, so a live provider (e.g. Google Places) can plug
 * into these same exports later. The functions below keep the exact
 * names and signatures the screens already call:
 *   getRestaurantFromYelp(city)
 *   getBusinessDetails(businessId)
 *   fetchAndFilterRestaurantsByTime(city, selectedTime)
 *
 * DATA: src/data/restaurants.seed.json — real names, cuisines, addresses,
 * coordinates, and opening hours for the demo cities. It has NO ratings,
 * review counts, or prices, because OpenStreetMap does not provide them;
 * the card shows cuisine, address, and hours instead. Photos are generic
 * Unsplash food photos, labelled "Illustrative photo" on the card — they
 * are NOT photos of the listed restaurants.
 *
 * HOURS SHAPE (canonical for this app): [{ day, start, end }] where day
 * follows Date.getDay() (0 = Sunday) and start/end are "HHMM" strings.
 * A restaurant with hours === null has unknown hours; the time filter
 * includes it rather than hiding it, since it cannot be proven closed.
 */

import seedData from "../data/restaurants.seed.json";
import { isOpenDuringSelectedTime } from "./restHours";

export const RESTAURANT_PROVIDER = "seeded";

const CITIES = seedData.cities || {};

// Short names users type or that autocomplete/geocoding may return.
const CITY_ALIASES = {
  la: "Los Angeles",
  l: "Los Angeles",
  "los angeles ca": "Los Angeles",
};

function normalizeCity(city) {
  if (!city || typeof city !== "string") return "";
  // "Buena Park, CA, USA" -> "buena park"; "Los Angeles" -> "los angeles".
  const first = city.split(",")[0].trim().toLowerCase();
  if (CITY_ALIASES[first]) return CITY_ALIASES[first];
  for (const key of Object.keys(CITIES)) {
    if (key.toLowerCase() === first) return key;
  }
  return first;
}

function restaurantsForCity(city) {
  const key = normalizeCity(city);
  const list = CITIES[key];
  if (!list) {
    console.warn(
      `Seeded provider: no restaurants for "${city}" (normalized: "${key}"). ` +
        `Demo cities: ${Object.keys(CITIES).join(", ")}.`
    );
    return [];
  }
  return list;
}

/**
 * Returns the open restaurants for a city. Same signature as the old
 * Yelp implementation; callers do not change.
 */
const getRestaurantFromYelp = async (city) => {
  const restaurants = restaurantsForCity(city);
  // `is_closed` is always false in the seed data, but keep the filter so
  // a future live provider with the same shape behaves identically.
  return restaurants.filter((r) => !r.is_closed);
};

/**
 * Returns one restaurant (including its hours). Previously this was one
 * network call per restaurant (N+1); the hours now ship with the dataset,
 * so there is no per-restaurant fetch at all.
 */
const getBusinessDetails = async (businessId) => {
  for (const list of Object.values(CITIES)) {
    const found = list.find((r) => r.id === businessId);
    if (found) return found;
  }
  return null;
};

const fetchAndFilterRestaurantsByTime = async (city, selectedTime) => {
  const validTime =
    selectedTime instanceof Date ? selectedTime : new Date(selectedTime);
  const restaurants = await getRestaurantFromYelp(city);
  const openRestaurants = restaurants.filter((restaurant) => {
    if (!restaurant.hours) return true; // Hours unknown: cannot prove closed.
    return isOpenDuringSelectedTime(restaurant.hours, validTime);
  });
  return openRestaurants;
};

export {
  getRestaurantFromYelp,
  getBusinessDetails,
  fetchAndFilterRestaurantsByTime,
};

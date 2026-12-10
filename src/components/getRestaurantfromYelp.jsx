/**
 * DISABLED LIVE PROVIDER — Yelp.
 *
 * This was the app's original restaurant source, but Yelp ended its free
 * tier (now $229/month with only a 30-day evaluation trial), so calls from
 * here fail and the deck stays empty. The app now uses
 * src/components/restaurantProvider.js, which reads a bundled dataset of
 * real restaurants and keeps these same function names/signatures.
 *
 * This file is kept intact (not deleted) so a live provider can plug back
 * into the same interface later — e.g. Google Places — by implementing
 * these three exports. Do not re-enable it without a paid Yelp key.
 */
import axios from "axios";
import { YELP_API_KEY } from "@env";
import { isOpenDuringSelectedTime } from "./restHours";

const getRestaurantFromYelp = async (city) => {
  try {
    const yelpUrl = `https://api.yelp.com/v3/businesses/search?location=${city}`;
    const response = await axios.get(yelpUrl, {
      headers: {
        Authorization: `Bearer ${YELP_API_KEY}`,
      },
    });

    if (response.data && Array.isArray(response.data.businesses)) {
      // Filter out closed restaurants using the `is_closed` flag from Yelp API
      const openRestaurants = response.data.businesses.filter(
        (restaurant) => !restaurant.is_closed
      );
      return openRestaurants; // Return only open restaurants
    } else {
      console.error(
        'Yelp API response does not contain "businesses" property or is not an array'
      );
      return []; // Return empty array if there's an issue with the data
    }
  } catch (error) {
    if (error.response) {
      console.error("API Error:", error.response.data);
      console.error("Status Code:", error.response.status);
    } else if (error.request) {
      console.error("No response received", error.request);
    } else {
      console.error("Error setting up request:", error.message);
    }
  }
};
// Function to fetch business details by ID
const getBusinessDetails = async (businessId) => {
  const url = `https://api.yelp.com/v3/businesses/${businessId}`;
  try {
    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${YELP_API_KEY}`,
      },
    });
    return response.data;
  } catch (error) {
    console.error("Error fetching business details:", error);
    return null;
  }
};

const fetchAndFilterRestaurantsByTime = async (city, selectedTime) => {
  console.log("Fetching restaurants for:", city, "at time:", selectedTime);

  const validTime =
    selectedTime instanceof Date ? selectedTime : new Date(selectedTime);
  const restaurants = await getRestaurantFromYelp(city);
  const openRestaurants = [];

  for (const restaurant of restaurants) {
    const details = await getBusinessDetails(restaurant.id);
    if (details && details.hours) {
      if (isOpenDuringSelectedTime(details.hours[0].open, validTime)) {
        openRestaurants.push(restaurant);
      }
    }
  }

  console.log(
    "Open restaurants:",
    openRestaurants.map((r) => r.name)
  );
  return openRestaurants;
};
export {
  getRestaurantFromYelp,
  getBusinessDetails,
  fetchAndFilterRestaurantsByTime,
};

# Swipe-Dine App

Swipe-Dine is a mobile app that helps users discover restaurants in their area and make dining decisions by swiping through restaurant options.

## Restaurant data: seeded dataset (no live API)

The app used to fetch restaurants from the Yelp Fusion API, but Yelp ended
its free tier — the API is now $229/month with only a 30-day evaluation
trial — so the swipe deck could no longer load anything. Instead of paying
for a demo app, the data layer was decoupled behind a provider interface
(`src/components/restaurantProvider.js`) and now reads a bundled dataset
of **real restaurants** (`src/data/restaurants.seed.json`).

- **Source:** OpenStreetMap contributors, via the Overpass API. Data is
  available under the ODbL — https://www.openstreetmap.org/copyright.
  Regenerate it with `node scripts/build-seed-data.mjs` (or
  `bun run scripts/build-seed-data.mjs`).
- **Demo cities:** Buena Park, Fullerton, Irvine, Los Angeles — 20
  restaurants each, with real names, cuisines, addresses, coordinates,
  and opening hours parsed into the app's `{ day, start, end }` shape
  (see `src/components/openingHours.js`).
- **What's missing, honestly:** OpenStreetMap has no ratings, review
  counts, prices, or photos, so the dataset has none — the card shows
  cuisine, address, and hours instead of inventing numbers. Photos are
  generic Unsplash food photos, labelled "Photo is illustrative" on the
  card; they are **not** photos of the listed restaurants.
- **Hours unknown:** some restaurants have no `opening_hours` in OSM.
  Their `hours` is `null`, and the time filter includes them rather than
  hiding them, since they cannot be proven closed.
- **Live mode (future):** the old Yelp implementation is kept in
  `src/components/getRestaurantfromYelp.jsx`, marked disabled. A live
  provider (e.g. Google Places API (New) — the app already has a Google
  key for autocomplete) can plug into the same three exports in
  `restaurantProvider.js` (`getRestaurantFromYelp`, `getBusinessDetails`,
  `fetchAndFilterRestaurantsByTime`) without touching the screens. A
  live provider must map its hours into the app's canonical shape:
  `{ day, start, end }`, day as `Date.getDay()` (0 = Sunday), times as
  `"HHMM"` strings.

## Installation

Before running the app, make sure you have the following dependencies installed on your machine:

- Node.js (version 18.x.x or newer — Node 24 also works)
- npm (Node Package Manager) or Bun
- Expo CLI

### Installing Node.js and npm

1. To install Node.js v18, you must install nvm:

* For macOS/Linux:
```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.1/install.sh | bash
```
* For Windows, use `nvm-windows`:
  ```bash
  Download and install from https://github.com/coreybutler/nvm-windows
  ```

2. Install Node.js v18 using nvm:

   ```bash
   nvm install 18
   nvm use 18
   ```
3. Verify the Node.js version:

   ```bash
    node -v
   ```
   This should output give `v18.x.x`.

### Installing Expo CLI

Expo CLI is required to run and manage React Native projects. Install Expo CLI globally by running the following command:

```bash
npm install -g expo-cli
```

## Running the App

To run the Swipe-Dine app on your local machine, follow these steps:

1. Clone the repository:

    ```bash
    git clone https://github.com/SohnJustin/Swipe-Dine.git
    ```

2. Navigate to the project directory:

    ```bash
    cd Swipe-Dine
    ```

3. Install dependencies:

    ```bash
    npm install --legacy-peer-deps
    ```

    (`npm install` alone fails on a peer-dependency conflict between
    `@react-native-firebase/app` and `@react-native-firebase/storage`;
    `--legacy-peer-deps` is the standard workaround for React Native
    projects of this era. `bun install` also works.)

4. Start the Expo development server:

    ```bash
    npm start
    or
    npx expo start
    ```

5. Open the Expo Go app on your mobile device.

6. Scan the QR code displayed in the terminal or Expo DevTools with your phone's camera.

7. Wait for Expo Go to load the app. You should now be able to use Swipe-Dine on your mobile device.

## Tests

Unit tests (Vitest) cover the seeded provider, the OSM opening-hours
parser, and the open-now time filter, including boundary cases
(opening/closing minute, overnight ranges, multi-range days, unknown
hours, empty results):

```bash
npm test        # or: bun run test
```

Tests run on every push / pull request via GitHub Actions
(`.github/workflows/ci.yml`).

To eyeball what the swipe deck would show for each demo city without
starting the app:

```bash
bun run scripts/demo-deck-check.mjs
```

## Dependency notes (Dec 2026)

- **Expo SDK 50 / React Native 0.73 were deliberately left as-is.**
  Upgrading the SDK across several majors is a real migration
  (config, native modules, Firebase majors) and cannot be verified
  without a device/emulator; the pivot does not need it. Revisit when
  there is a device to test against.
- **Vitest 5 was added** as the test runner (devDependency) — it tests
  the pure-JS data layer without needing a React Native runtime.
- **No other dependencies were changed.** Axios is still used by the
  disabled Yelp module; if that module is ever removed, axios can go
  with it.

## What changed in the pivot (Dec 2026)

- `src/components/restaurantProvider.js` (new): the data layer. Same
  function names/signatures the screens already call, now backed by the
  seeded dataset. `getBusinessDetails` no longer makes a network call
  per restaurant — hours ship with the data, killing the old N+1 pattern.
- `src/data/restaurants.seed.json` (new): 80 real restaurants, 20 per
  demo city, built by `scripts/build-seed-data.mjs`.
- `src/components/openingHours.js` (new): OSM `opening_hours` parser.
- `src/components/restHours.jsx`: now handles multiple ranges per day
  and overnight ranges (including the spill past midnight into the next
  day). Day numbering is `Date.getDay()` (0 = Sunday).
- `src/screenRoute/HomeScreen.jsx`: imports the provider; fixed the
  review-count display (it read `restaurant.reviews`, which does not
  exist — cards showed "(undefined reviews)"); rating/price lines now
  only render when the data has them; added an address line and the
  "Photo is illustrative" label.
- `src/pageLayout/searchBar.jsx`: removed the duplicate Yelp request
  that fired on every city select and discarded its result; selecting a
  city now just tells HomeScreen, which fetches once via the provider.
- `firebase/dbOperations.js`: liked restaurants now save flattened
  top-level `latitude`/`longitude` (from `coordinates`) so "View on Map"
  works; `LikedScreen` also falls back to `coordinates` for likes saved
  before this fix. Also fixed a missing `Alert` import.
- `src/components/getRestaurantfromYelp.jsx`: kept as the disabled live
  provider; the `console.log` that printed the full API key was removed.
- `src/components/localRestaurant.jsx`: deleted — dead code with the
  wrong shape for the card, replaced by the seed dataset.
- `tests/` + `vitest.config.mjs` + `.github/workflows/ci.yml` (new):
  30 unit tests and CI.

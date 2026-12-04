// Pulls the clinic's latest Google reviews (Places API, New) and puts every new positive one on the site.
//
// - Adds 4–5 star reviews that have text and are not on the page yet, at the top of the reviews list
//   (between the AUTO-REVIEWS markers in index.html).
// - Updates the star average and the review count shown next to the reviews.
// - Appends what it added to data/reviews-log.json, so the clinic's daily design job knows what is new.
//
// Run: GOOGLE_PLACES_KEY=... node scripts/update-reviews.mjs   (add --dry to print without writing)
// From Google Maps (newest first, catches more than the API's 5): run scripts/maps-reviews.browser.js in the
// Maps reviews panel, save its JSON, then: node scripts/update-reviews.mjs --sample <that.json>
// Reviews by staff or duplicates go in data/reviews-skip.json (author names or review texts) and are never added.
// Offline test: node scripts/update-reviews.mjs --sample <place.json> --dry  (same shape as the API response)

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";

const PLACE_ID = "ChIJnU3T64ZjNhQRn745Nrwp6pM"; // Gozor Dental Center on Google Maps
const MIN_STARS = 4;
const PAGE = "index.html";
const LOG = "data/reviews-log.json";
const START = "<!-- AUTO-REVIEWS:START -->";
const END = "<!-- AUTO-REVIEWS:END -->";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const sampleIdx = args.indexOf("--sample");

async function fetchPlace() {
  if (sampleIdx >= 0) return JSON.parse(readFileSync(args[sampleIdx + 1], "utf8"));
  const key = process.env.GOOGLE_PLACES_KEY;
  if (!key) throw new Error("GOOGLE_PLACES_KEY is not set");
  const res = await fetch(`https://places.googleapis.com/v1/places/${PLACE_ID}?languageCode=ar`, {
    headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "rating,userRatingCount,reviews" },
  });
  if (!res.ok) throw new Error(`Places API ${res.status}: ${await res.text()}`);
  return res.json();
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const norm = (s) => s.replace(/\s+/g, " ").trim();

// "Ahmed Ezz" -> "Ahmed E."; a single word or a non-Latin name stays as written.
function shortName(full) {
  const parts = norm(full || "").split(" ");
  if (parts.length < 2) return parts[0] || "مريض";
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

function card(r) {
  const latin = /^[A-Za-z]/.test(r.author);
  return [
    `          <li class="quote card" data-reveal>`,
    `            <span class="stars" role="img" aria-label="${r.stars} نجوم">${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</span>`,
    `            <blockquote><p>${esc(r.text)}</p></blockquote>`,
    `            <p class="quote-by"><bdi${latin ? ' dir="ltr"' : ""}>${esc(r.author)}</bdi><span class="mono">GOOGLE</span></p>`,
    `          </li>`,
  ].join("\n");
}

const place = await fetchPlace();
let html = readFileSync(PAGE, "utf8");
if (!html.includes(START) || !html.includes(END)) throw new Error("AUTO-REVIEWS markers missing in index.html");

const pageText = norm(html);
const skip = existsSync("data/reviews-skip.json") ? JSON.parse(readFileSync("data/reviews-skip.json", "utf8")).map(norm) : [];
const fresh = [];
for (const rv of place.reviews || []) {
  const text = norm(rv.originalText?.text || rv.text?.text || "");
  const stars = Math.round(rv.rating || 0);
  if (!text || stars < MIN_STARS) continue;
  if (skip.includes(norm(rv.authorAttribution?.displayName || "")) || skip.includes(text)) continue;
  if (pageText.includes(norm(esc(text)))) continue; // already on the site (added by hand or earlier)
  fresh.push({
    id: rv.name,
    author: shortName(rv.authorAttribution?.displayName),
    text,
    stars,
    published: rv.publishTime || null,
  });
}

// Newest first, inserted right after the START marker.
fresh.sort((a, b) => String(b.published).localeCompare(String(a.published)));
if (fresh.length) html = html.replace(START, START + "\n" + fresh.map(card).join("\n"));

// Rating summary next to the reviews.
if (place.userRatingCount) html = html.replace(/من \d+ تقييمًا/, `من ${place.userRatingCount} تقييمًا`);
if (place.rating) html = html.replace(/(<span class="rating-num mono">)[\d.]+(<\/span>)/, `$1${place.rating.toFixed(1)}$2`);

console.log(`rating ${place.rating} from ${place.userRatingCount}; new positive reviews: ${fresh.length}`);
for (const r of fresh) console.log(`  + ${r.stars}★ ${r.author}: ${r.text}`);

if (dry) process.exit(0);
writeFileSync(PAGE, html);
if (fresh.length) {
  if (!existsSync("data")) mkdirSync("data");
  const log = existsSync(LOG) ? JSON.parse(readFileSync(LOG, "utf8")) : [];
  const now = new Date().toISOString();
  for (const r of fresh) log.push({ ...r, addedAt: now });
  writeFileSync(LOG, JSON.stringify(log, null, 2) + "\n");
}

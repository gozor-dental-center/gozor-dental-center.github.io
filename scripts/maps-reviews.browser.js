// Run in the Google Maps page of the clinic, on the "المراجعات" tab sorted by "الأحدث".
// Must be the signed-in browser: logged out, Maps hides reviews. Loads all reviews, expands "المزيد", and returns JSON in the same shape as the Places API,
// for: node scripts/update-reviews.mjs --sample <file>
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const panel = document.querySelector("div.m6QErb.DxyBCb");
  for (let i = 0; i < 8 && panel; i++) { panel.scrollTop = panel.scrollHeight; await wait(1200); }
  document.querySelectorAll("div.jftiEf button.w8nwRe").forEach((b) => b.click());
  await wait(800);
  const reviews = [...document.querySelectorAll("div.jftiEf")].map((e, i) => ({
    name: "maps/" + (e.getAttribute("data-review-id") || String(i)).slice(-24),
    rating: parseInt(e.querySelector(".kvMYJc")?.getAttribute("aria-label") || "0", 10),
    originalText: { text: (e.querySelector(".wiI7pd")?.innerText || "").replace(/\s+/g, " ").trim() },
    authorAttribution: { displayName: e.querySelector(".d4r55")?.innerText.trim() || "" },
    publishTime: String(1e6 - i).padStart(7, "0"), // page order: newest first
  }));
  const count = parseInt((document.body.innerText.match(/عدد التعليقات:\s*([\d٠-٩]+)/) || [])[1]?.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)) || "0", 10);
  const rating = parseFloat(document.querySelector("div.fontDisplayLarge")?.innerText || "0") || undefined;
  // Only reviews with text, newest 15: small enough to save by hand.
  return JSON.stringify({ rating, userRatingCount: count || undefined, reviews: reviews.filter((r) => r.originalText.text).slice(0, 15) });
})();

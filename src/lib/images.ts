/**
 * Curated Unsplash CDN photos (images.unsplash.com) — no API key, no signup.
 * Each category maps to a known stable photo ID. The init route derives an
 * imageKeyword from the idea; this picks the banner for it.
 */
const img = (id: string) =>
  `https://images.unsplash.com/${id}?q=80&w=1600&auto=format&fit=crop`;

export const CATEGORY_IMAGES: Record<string, string> = {
  "car wash": img("photo-1520340356584-f9917d1eea6f"),
  bakery: img("photo-1509440159596-0249088772ff"),
  coffee: img("photo-1495474472287-4d71bcdd2085"),
  stickers: img("photo-1541961017774-22349e4a1262"),
  tutoring: img("photo-1522202176988-66273c2fd55f"),
  sneakers: img("photo-1549298916-b41d501d3772"),
  clothing: img("photo-1441986300917-64674bd600d8"),
  restaurant: img("photo-1517248135467-4c7edcad34c4"),
  fitness: img("photo-1534438327276-14e5300c3a48"),
  beauty: img("photo-1560066984-138dadb4c035"),
  "tech office": img("photo-1497366216548-37526070297c"),
  workspace: img("photo-1497366811353-6870744d04b2"),
};

const KEYWORD_RULES: [RegExp, string][] = [
  [/car wash|detailing|auto|vehicle/, "car wash"],
  [/bak|cookie|cake|bread|pastry|dessert/, "bakery"],
  [/coffee|cafe|espresso|latte|tea|drink|juice|smoothie/, "coffee"],
  [/sticker|pin|art|draw|print|design|poster/, "stickers"],
  [/tutor|teach|lesson|class|school|study|math|english/, "tutoring"],
  [/sneaker|shoe|resell|streetwear/, "sneakers"],
  [/cloth|fashion|thrift|vintage|shirt|hoodie/, "clothing"],
  [/food|restaurant|taco|burger|pizza|kitchen|meal|snack/, "restaurant"],
  [/gym|fitness|train|boxing|sport|yoga/, "fitness"],
  [/beauty|salon|hair|nail|makeup|skin/, "beauty"],
  [/dropship|shopify|ecommerce|online store|shipping|package/, "clothing"],
  [/app|software|tech|saas|website|ai|online platform/, "tech office"],
];

/** Map an imageKeyword (or raw idea text) to a curated banner photo URL. */
export function bannerFor(keywordOrIdea: string): { bannerUrl: string; category: string } {
  const text = (keywordOrIdea || "").toLowerCase();
  for (const [pattern, category] of KEYWORD_RULES) {
    if (pattern.test(text)) return { bannerUrl: CATEGORY_IMAGES[category], category };
  }
  return { bannerUrl: CATEGORY_IMAGES.workspace, category: "workspace" };
}

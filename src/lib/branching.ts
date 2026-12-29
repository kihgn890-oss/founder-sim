import type { SetupChoice } from "./types";

/**
 * Detailed business branching. Every category gets 4 connected decisions
 * (platform/channel, supplier/source, product focus, growth/risk model).
 * Each option moves real economics: demand, market price, derived unit cost,
 * fixed costs, waste, elasticity, starting rating. No option is free —
 * every upside is paid for somewhere else.
 */
export interface BranchEffects {
  demandFactor: number;
  priceFactor: number;
  /** Multiplies derived unit cost (still locked, never user-typed). */
  costFactor: number;
  fixedAdd: number; // $/week
  wasteDelta: number;
  elasticityDelta: number;
  ratingDelta: number;
  /** Hard weekly capacity (hours in a week are finite). */
  capacityCap?: number;
}

export interface BranchOption {
  id: string;
  label: string;
  detail: string;
  /** Plain-language economics, shown on the card. */
  trade: string;
  effects: Partial<BranchEffects>;
  channelLabel?: string;
  productLabel?: string;
}

export interface BranchQuestion {
  id: string;
  title: string;
  subtitle: string;
  options: BranchOption[];
}

const q = (
  id: string,
  title: string,
  subtitle: string,
  options: BranchOption[],
): BranchQuestion => ({ id, title, subtitle, options });

const o = (
  id: string,
  label: string,
  detail: string,
  trade: string,
  effects: Partial<BranchEffects>,
  extra?: { channelLabel?: string; productLabel?: string },
): BranchOption => ({ id, label, detail, trade, effects, ...extra });

export const BRANCHING: Record<string, BranchQuestion[]> = {
  dropshipping: [
    q("platform", "Where do you sell?", "The platform takes fees but brings buyers. This is your rent on the internet.", [
      o("shopify", "Your own Shopify store", "Your brand, your storefront, you bring all the traffic yourself.", "Demand −15% (no built-in buyers) · fixed +$15/wk subscription · cost −5% (no marketplace cut)", { demandFactor: 0.85, fixedAdd: 15, costFactor: 0.95 }, { channelLabel: "Shopify store" }),
      o("amazon", "Amazon marketplace", "Millions of buyers already searching — Amazon takes ~15% referral fee and sets the rules.", "Demand +35% · cost +12% (referral + FBA-style fees) · elasticity +0.2 (price comparison is brutal)", { demandFactor: 1.35, costFactor: 1.12, elasticityDelta: 0.2 }, { channelLabel: "Amazon marketplace" }),
      o("ebay", "eBay", "Auction + fixed-price buyers hunting deals. Cheaper fees, older audience.", "Demand +15% · price −5% (deal hunters) · cost +6% fees", { demandFactor: 1.15, priceFactor: 0.95, costFactor: 1.06 }, { channelLabel: "eBay" }),
      o("tiktok-shop", "TikTok Shop", "Impulse buys from video. Explosive when it works, dead when the algorithm moves on.", "Demand +25% · elasticity +0.3 (pure impulse) · rating −0.2 (shipping complaints)", { demandFactor: 1.25, elasticityDelta: 0.3, ratingDelta: -0.2 }, { channelLabel: "TikTok Shop" }),
    ]),
    q("supplier", "Who supplies your products?", "You never touch inventory — but shipping time and quality are your reputation.", [
      o("aliexpress", "AliExpress (China)", "Cheapest units on earth, 10–20 day shipping, quality is a coin flip.", "Cost −25% · rating −0.3 (slow shipping, refunds) · waste +0.1", { costFactor: 0.75, ratingDelta: -0.3, wasteDelta: 0.1 }),
      o("local-wholesaler", "Local wholesaler", "2–3 day shipping, you can inspect samples, prices are honest but not cheap.", "Cost +10% · rating +0.2 · demand +5% (fast delivery badge)", { costFactor: 1.1, ratingDelta: 0.2, demandFactor: 1.05 }),
      o("private-label", "Private label (your brand)", "Factory puts YOUR logo on it. Higher minimums, real brand equity.", "Cost +18% · price +15% (brand premium) · fixed +$20/wk · elasticity −0.2", { costFactor: 1.18, priceFactor: 1.15, fixedAdd: 20, elasticityDelta: -0.2 }),
      o("print-on-demand", "Print-on-demand", "Printed only when ordered. Zero inventory risk, thin margins, generic quality.", "Cost +22% · waste −0.3 (nothing unsold) · price −5%", { costFactor: 1.22, wasteDelta: -0.3, priceFactor: 0.95 }),
    ]),
    q("product", "What items do you sell?", "Niche beats general. Every niche has a different buyer and margin.", [
      o("phone-accessories", "Phone accessories", "Cases, chargers, stands. Huge demand, razor-thin margins, everyone sells them.", "Demand +30% · price −20% · elasticity +0.3", { demandFactor: 1.3, priceFactor: 0.8, elasticityDelta: 0.3 }, { productLabel: "phone accessory" }),
      o("pet-products", "Pet products", "Owners spend emotionally on pets. Repeat buyers, forgiving prices.", "Price +10% · elasticity −0.2 · demand +10%", { priceFactor: 1.1, elasticityDelta: -0.2, demandFactor: 1.1 }, { productLabel: "pet product" }),
      o("home-gadgets", "Home gadgets", "Problem-solver gadgets that demo well in 15-second videos.", "Demand +15% · price +5% · waste +0.1 (trend dies fast)", { demandFactor: 1.15, priceFactor: 1.05, wasteDelta: 0.1 }, { productLabel: "home gadget" }),
      o("beauty-tools", "Beauty tools", "Skincare devices and tools. High margins, high return rates, trust matters.", "Price +20% · cost +10% · rating −0.1 (returns)", { priceFactor: 1.2, costFactor: 1.1, ratingDelta: -0.1 }, { productLabel: "beauty tool" }),
    ]),
    q("growth", "How do customers find you?", "Dropshipping lives or dies on traffic cost.", [
      o("tiktok-organic", "TikTok organic videos", "Free, but you are the content machine. One video can change everything.", "Fixed +$0 · demand +10% · elasticity +0.1", { demandFactor: 1.1, elasticityDelta: 0.1 }),
      o("meta-ads", "Meta / Instagram ads", "Pay per click. Predictable traffic, and the meter never stops.", "Demand +20% · fixed +$35/wk ad baseline", { demandFactor: 1.2, fixedAdd: 35 }),
      o("influencers", "Micro-influencers", "Send free units to small creators. Trust transfers, control doesn't.", "Demand +15% · cost +8% (free units) · rating +0.1", { demandFactor: 1.15, costFactor: 1.08, ratingDelta: 0.1 }),
      o("seo", "SEO / Google search", "Slow compounding. Week 1 is quiet, week 12 the traffic is free.", "Demand −10% now · fixed +$10/wk tools · elasticity −0.1", { demandFactor: 0.9, fixedAdd: 10, elasticityDelta: -0.1 }),
    ]),
  ],

  tutoring: [
    q("subject", "What do you teach?", "Parents pay for outcomes, not hours. Subject = willingness to pay.", [
      o("math", "Math", "The universal pain point. Steady demand all year.", "Demand +15% · elasticity −0.1", { demandFactor: 1.15, elasticityDelta: -0.1 }, { productLabel: "math lesson" }),
      o("exam-prep", "Exam prep (SAT/AP)", "Deadline panic = premium prices. Seasonal spikes before tests.", "Price +35% · demand −10% · elasticity −0.2", { priceFactor: 1.35, demandFactor: 0.9, elasticityDelta: -0.2 }, { productLabel: "exam-prep session" }),
      o("english", "English / languages", "Huge market, lots of competition from apps and native speakers.", "Demand +20% · price −10% · elasticity +0.2", { demandFactor: 1.2, priceFactor: 0.9, elasticityDelta: 0.2 }, { productLabel: "language lesson" }),
      o("coding", "Coding for kids", "Parents see future income. Fewer tutors can actually teach it.", "Price +25% · demand −5% · cost +10% (materials/software)", { priceFactor: 1.25, demandFactor: 0.95, costFactor: 1.1 }, { productLabel: "coding lesson" }),
    ]),
    q("format", "How do lessons happen?", "Your hours are the inventory. Format decides how many you can sell.", [
      o("one-on-one", "1-on-1 in person", "Premium attention, travel time eats your schedule.", "Price +15% · demand −15% (capacity)", { priceFactor: 1.15, demandFactor: 0.85 }),
      o("online", "Online video calls", "No travel, students anywhere, screen fatigue is real.", "Demand +25% · price −10% · cost −10%", { demandFactor: 1.25, priceFactor: 0.9, costFactor: 0.9 }, { channelLabel: "online video lessons" }),
      o("small-group", "Small groups (3–5)", "One hour, five payments. Parents pay less, you earn more per hour.", "Demand +40% · price −25% · rating −0.1", { demandFactor: 1.4, priceFactor: 0.75, ratingDelta: -0.1 }),
      o("homework-club", "Homework club / drop-in", "Cheap, casual, volume. Less transformation, more babysitting.", "Demand +50% · price −40% · elasticity +0.2", { demandFactor: 1.5, priceFactor: 0.6, elasticityDelta: 0.2 }),
    ]),
    q("students", "Where do students come from?", "Trust is the whole business.", [
      o("school-word", "Word of mouth at school", "Free and trusted — but growth is one happy parent at a time.", "Demand −5% · rating +0.2", { demandFactor: 0.95, ratingDelta: 0.2 }, { channelLabel: "school word of mouth" }),
      o("platform", "Tutoring platform", "Instant students, platform takes 20–30% and owns the relationship.", "Demand +35% · cost +25% (platform cut)", { demandFactor: 1.35, costFactor: 1.25 }, { channelLabel: "tutoring platform" }),
      o("parent-groups", "Parent WhatsApp/Facebook groups", "Where parents actually ask. Reputation spreads fast, both ways.", "Demand +15% · rating +0.1", { demandFactor: 1.15, ratingDelta: 0.1 }, { channelLabel: "parent groups" }),
    ]),
    q("package", "How do you charge?", "Packages = cash up front, but refunds if you disappoint.", [
      o("per-lesson", "Pay per lesson", "Flexible for parents, unpredictable for you. No-shows cost you.", "Waste +0 (empty slots) · demand +5%", { demandFactor: 1.05 }),
      o("monthly-pack", "Monthly package (8 lessons)", "Cash up front, committed students, real progress you can show.", "Demand −10% (commitment) · price +5% · rating +0.1", { demandFactor: 0.9, priceFactor: 1.05, ratingDelta: 0.1 }),
      o("results-guarantee", "Grade-improvement guarantee", "Bold promise, premium price — and you eat the failures.", "Price +20% · demand +10% · cost +15% (make-up lessons)", { priceFactor: 1.2, demandFactor: 1.1, costFactor: 1.15 }),
    ]),
  ],

  bakery: [
    q("products", "What do you bake?", "Menu focus decides waste. Everything unsold tonight is trash.", [
      o("cookies", "Cookies & brownies", "Impulse price, easy transport, every student is a customer.", "Demand +20% · price −10%", { demandFactor: 1.2, priceFactor: 0.9 }, { productLabel: "cookie pack" }),
      o("cakes", "Custom cakes", "Birthday money is serious money. Orders only, zero waste if planned.", "Price +150% · demand −60% · waste −0.4", { priceFactor: 2.5, demandFactor: 0.4, wasteDelta: -0.4, capacityCap: 16 }, { productLabel: "custom cake" }),
      o("bread", "Bread & pastries", "Daily staple, morning rush, thin margins vs supermarkets.", "Demand +30% · price −20% · elasticity +0.2", { demandFactor: 1.3, priceFactor: 0.8, elasticityDelta: 0.2 }, { productLabel: "pastry" }),
      o("healthy", "Healthy / protein bakes", "Gym crowd pays premium for macros. Niche but loyal.", "Price +30% · demand −15% · elasticity −0.2", { priceFactor: 1.3, demandFactor: 0.85, elasticityDelta: -0.2 }, { productLabel: "protein bake" }),
    ]),
    q("location", "Where do you sell?", "Foot traffic is demand you don't have to buy.", [
      o("school", "School hallway / lunch", "Captive hungry audience, zero rent, school can shut you down.", "Demand +25% · fixed −$20/wk", { demandFactor: 1.25, fixedAdd: -20 }, { channelLabel: "school lunch sales" }),
      o("market-stall", "Weekend market stall", "Real foot traffic, stall fee, weather risk.", "Demand +15% · fixed +$40/wk stall", { demandFactor: 1.15, fixedAdd: 40 }, { channelLabel: "market stall" }),
      o("instagram-orders", "Instagram pre-orders", "Bake only what's sold. No waste, but marketing is your job.", "Waste −0.5 · demand −10%", { wasteDelta: -0.5, demandFactor: 0.9 }, { channelLabel: "Instagram pre-orders" }),
      o("cafe-wholesale", "Wholesale to cafés", "Steady bulk orders, café takes its margin, payment is slow.", "Demand +20% · price −30% · waste −0.3", { demandFactor: 1.2, priceFactor: 0.7, wasteDelta: -0.3 }, { channelLabel: "café wholesale" }),
    ]),
    q("ingredients", "Ingredient quality?", "Customers taste the difference — and so does your margin.", [
      o("budget", "Budget bulk ingredients", "Cheapest flour and butter. Fine for cookies, noticed in cakes.", "Cost −20% · rating −0.2", { costFactor: 0.8, ratingDelta: -0.2 }),
      o("standard", "Standard quality", "The honest middle most bakeries use.", "No change — baseline economics", {}),
      o("premium", "Premium / organic", "Real vanilla, good chocolate. Story you can charge for.", "Cost +30% · price +25% · rating +0.2 · elasticity −0.2", { costFactor: 1.3, priceFactor: 1.25, ratingDelta: 0.2, elasticityDelta: -0.2 }),
    ]),
    q("production", "Production setup?", "Your oven hours cap your revenue.", [
      o("home-oven", "Home oven", "Free equipment, small batches, family kitchen wars.", "Fixed −$15/wk · demand −10% (capacity)", { fixedAdd: -15, demandFactor: 0.9 }),
      o("rented-kitchen", "Rented commercial kitchen", "Real capacity, health permits, real rent.", "Demand +25% · fixed +$70/wk", { demandFactor: 1.25, fixedAdd: 70 }),
      o("partner-bakery", "Partner bakery off-hours", "Their ovens at night, their rules, shared margin.", "Demand +15% · cost +10% · fixed +$25/wk", { demandFactor: 1.15, costFactor: 1.1, fixedAdd: 25 }),
    ]),
  ],

  "car-wash": [
    q("service", "What service exactly?", "Waterless vs full detail = totally different business.", [
      o("waterless", "Waterless eco wash", "Spray and wipe in parking garages. No water hookup needed.", "Demand +10% · cost −15%", { demandFactor: 1.1, costFactor: 0.85 }, { productLabel: "waterless car wash" }),
      o("full-detail", "Full interior + exterior detail", "2 hours per car, premium price, picky customers.", "Price +120% · demand −55% · cost +40%", { priceFactor: 2.2, demandFactor: 0.45, costFactor: 1.4, capacityCap: 18 }, { productLabel: "full detail" }),
      o("basic-wash", "Basic exterior wash", "Fast, cheap, volume. Compete with every hose in the city.", "Price −30% · demand +35% · elasticity +0.3", { priceFactor: 0.7, demandFactor: 1.35, elasticityDelta: 0.3 }, { productLabel: "basic wash" }),
      o("subscription", "Monthly subscription plans", "Recurring revenue, cars on schedule, churn if quality slips.", "Demand −10% · price +10% · rating +0.1 · elasticity −0.2", { demandFactor: 0.9, priceFactor: 1.1, ratingDelta: 0.1, elasticityDelta: -0.2 }),
    ]),
    q("territory", "Where do you find cars?", "Density is profit: 10 cars in one garage beats 10 across the city.", [
      o("apartments", "Apartment complexes", "Door-to-door in buildings. One yes = neighbors watching.", "Demand +20%", { demandFactor: 1.2 }, { channelLabel: "apartment complexes" }),
      o("office-parking", "Office parking lots", "Cars sit 8 hours. Fleet deals possible, permission needed.", "Demand +15% · price +5%", { demandFactor: 1.15, priceFactor: 1.05 }, { channelLabel: "office parking lots" }),
      o("driveway", "Customers' driveways (booking app)", "Travel between jobs eats your day.", "Demand −10% · cost +10% (travel)", { demandFactor: 0.9, costFactor: 1.1 }, { channelLabel: "driveway bookings" }),
      o("mall-partner", "Mall parking partnership", "Endless cars, mall takes a cut, prime spots cost rent.", "Demand +35% · fixed +$60/wk · cost +8%", { demandFactor: 1.35, fixedAdd: 60, costFactor: 1.08 }, { channelLabel: "mall parking" }),
    ]),
    q("equipment", "Equipment level?", "Tools decide speed, and speed decides cars per day.", [
      o("bucket-kit", "Bucket + microfiber kit", "$50 startup. Slow, arms get tired, quality varies.", "Fixed −$20/wk · demand −15% (capacity) · rating −0.1", { fixedAdd: -20, demandFactor: 0.85, ratingDelta: -0.1 }),
      o("pro-kit", "Pro kit (pressure washer, vacuum)", "Fast, consistent, looks professional in photos.", "Demand +15% · fixed +$25/wk · rating +0.1", { demandFactor: 1.15, fixedAdd: 25, ratingDelta: 0.1 }),
      o("premium-products", "Premium ceramic products", "Upsell territory: coatings customers brag about.", "Price +30% · cost +35% · elasticity −0.1", { priceFactor: 1.3, costFactor: 1.35, elasticityDelta: -0.1 }),
    ]),
    q("team", "Solo or crew?", "Labor is your biggest cost — and your capacity ceiling.", [
      o("solo", "Just me", "Every dollar is yours. Every car is also yours.", "Baseline — capacity capped by your hours", {}),
      o("helper", "One helper (weekends)", "Double capacity on peak days, wages whether cars come or not.", "Demand +30% · fixed +$80/wk wages", { demandFactor: 1.3, fixedAdd: 80 }),
    ]),
  ],

  stickers: [
    q("designs", "What designs?", "Designs are inventory that goes stale. Trend timing is everything.", [
      o("anime-memes", "Anime & meme stickers", "Students buy identity. Trends die in weeks.", "Demand +30% · waste +0.2 · elasticity +0.2", { demandFactor: 1.3, wasteDelta: 0.2, elasticityDelta: 0.2 }),
      o("original-art", "Original art", "Your style, your fans, slower start, real brand.", "Demand −10% · price +20% · rating +0.2 · elasticity −0.2", { demandFactor: 0.9, priceFactor: 1.2, ratingDelta: 0.2, elasticityDelta: -0.2 }),
      o("custom-orders", "Custom orders (names, logos)", "Made to order = no waste. Design time per order is the cost.", "Waste −0.4 · price +40% · demand −20% · cost +20%", { wasteDelta: -0.4, priceFactor: 1.4, demandFactor: 0.8, costFactor: 1.2 }, { productLabel: "custom sticker" }),
      o("school-spirit", "School / team spirit packs", "Bulk orders from clubs and teams. Seasonal but big.", "Demand +15% · price −10% · waste +0.1", { demandFactor: 1.15, priceFactor: 0.9, wasteDelta: 0.1 }),
    ]),
    q("production", "How are they made?", "Print quality = whether it survives a water bottle.", [
      o("home-printer", "Home printer + cutter", "Cheap, fast, colors fade, not waterproof.", "Cost −30% · rating −0.3", { costFactor: 0.7, ratingDelta: -0.3 }),
      o("print-shop", "Local print shop", "Waterproof vinyl, minimum orders, professional finish.", "Cost +15% · rating +0.2 · waste +0.1 (minimums)", { costFactor: 1.15, ratingDelta: 0.2, wasteDelta: 0.1 }),
      o("bulk-online", "Bulk online printing", "Cheapest per unit at 500+, cash tied up in boxes.", "Cost −15% · waste +0.25", { costFactor: 0.85, wasteDelta: 0.25 }),
    ]),
    q("channel", "Where do you sell?", "Impulse products need eyeballs at the right moment.", [
      o("school", "At school, in person", "Zero fees, instant feedback, limited to one building.", "Demand −5% · cost −10% (no fees/shipping)", { demandFactor: 0.95, costFactor: 0.9 }, { channelLabel: "in-person at school" }),
      o("instagram", "Instagram + DM orders", "Your school plus strangers. Shipping eats margin on $6 items.", "Demand +25% · cost +12% (shipping/fees)", { demandFactor: 1.25, costFactor: 1.12 }, { channelLabel: "Instagram DM orders" }),
      o("etsy", "Etsy shop", "Global buyers searching stickers. Fees ~10%, competition global too.", "Demand +35% · cost +10% fees · elasticity +0.2", { demandFactor: 1.35, costFactor: 1.1, elasticityDelta: 0.2 }, { channelLabel: "Etsy" }),
    ]),
    q("bundles", "Pricing model?", "A $6 sticker with $2 shipping is a math problem.", [
      o("single", "Single stickers", "Simple, impulse, shipping kills online orders.", "Baseline", {}),
      o("packs", "3-packs & bundles", "Higher basket, shipping makes sense, fewer decisions.", "Price +80% per order · demand −25% · cost +60%", { priceFactor: 1.8, demandFactor: 0.75, costFactor: 1.6 }, { productLabel: "sticker 3-pack" }),
      o("subscription", "Monthly sticker club", "Recurring mail joy. Churn and design pressure monthly.", "Demand −15% · price +50% · elasticity −0.3", { demandFactor: 0.85, priceFactor: 1.5, elasticityDelta: -0.3 }, { productLabel: "sticker club month" }),
    ]),
  ],

  resale: [
    q("niche", "What do you resell?", "Knowledge edge = margin. Pick what you can authenticate.", [
      o("sneakers", "Sneakers", "Liquid market, fakes everywhere, prices public to the dollar.", "Demand +20% · elasticity +0.2", { demandFactor: 1.2, elasticityDelta: 0.2 }, { productLabel: "resold sneakers" }),
      o("streetwear", "Streetwear / vintage clothing", "Thrift finds, taste is the edge, sizes are the risk.", "Cost −15% · waste +0.15 · price −10%", { costFactor: 0.85, wasteDelta: 0.15, priceFactor: 0.9 }, { productLabel: "vintage clothing item" }),
      o("electronics", "Phones & electronics", "High ticket, fast turnover, scam and defect risk.", "Price +60% · cost +45% · demand −10% · rating −0.1", { priceFactor: 1.6, costFactor: 1.45, demandFactor: 0.9, ratingDelta: -0.1 }, { productLabel: "resold device" }),
      o("cards-collectibles", "Cards & collectibles", "Grading, hype cycles, tiny shipping, big swings.", "Price +30% · waste −0.1 · elasticity +0.3", { priceFactor: 1.3, wasteDelta: -0.1, elasticityDelta: 0.3 }, { productLabel: "collectible" }),
    ]),
    q("sourcing", "Where do you source?", "You make money when you BUY, not when you sell.", [
      o("thrift", "Thrift stores & flea markets", "Time-intensive treasure hunt. Best margins, worst consistency.", "Cost −25% · demand −10% (inconsistent stock)", { costFactor: 0.75, demandFactor: 0.9 }),
      o("online-deals", "Online deal hunting", "Marketplace mispricings at 2am. Speed wins.", "Cost −10% · fixed +$10/wk tools", { costFactor: 0.9, fixedAdd: 10 }),
      o("retail-drops", "Retail drops & raffles", "Buy at retail, sell at hype price. Bots and luck decide.", "Cost +15% · demand +15% · waste +0.1", { costFactor: 1.15, demandFactor: 1.15, wasteDelta: 0.1 }),
      o("wholesale-lots", "Wholesale lots / pallets", "Bulk cheap, half of it is junk you must move.", "Cost −20% · waste +0.3", { costFactor: 0.8, wasteDelta: 0.3 }),
    ]),
    q("channel", "Where do you sell?", "Fees vs audience, the eternal trade.", [
      o("instagram", "Instagram DMs", "No fees, your reputation is the escrow.", "Cost −8% · demand −10%", { costFactor: 0.92, demandFactor: 0.9 }, { channelLabel: "Instagram DMs" }),
      o("stockx-goat", "StockX / GOAT", "Instant liquidity, authentication, ~9–12% all-in fees.", "Demand +35% · cost +12% fees · elasticity +0.2", { demandFactor: 1.35, costFactor: 1.12, elasticityDelta: 0.2 }, { channelLabel: "StockX / GOAT" }),
      o("ebay", "eBay", "Huge audience, 13% fees, buyer-protection chargebacks.", "Demand +25% · cost +13% fees", { demandFactor: 1.25, costFactor: 1.13 }, { channelLabel: "eBay" }),
      o("local-meetup", "Local meetups", "Cash in hand, no shipping, safety and no-shows.", "Cost −10% · demand −15% · waste +0.05", { costFactor: 0.9, demandFactor: 0.85, wasteDelta: 0.05 }, { channelLabel: "local meetups" }),
    ]),
    q("strategy", "Holding strategy?", "Inventory sitting is cash sleeping.", [
      o("quick-flip", "Quick flips (days)", "Small margin, fast cash cycle, constant sourcing grind.", "Price −8% · demand +15% · waste −0.1", { priceFactor: 0.92, demandFactor: 1.15, wasteDelta: -0.1 }),
      o("hold-hype", "Hold for hype peaks", "Buy quiet, sell loud. Or watch the trend die in your closet.", "Price +15% · waste +0.2 · demand −10%", { priceFactor: 1.15, wasteDelta: 0.2, demandFactor: 0.9 }),
    ]),
  ],

  coffee: [
    q("menu", "What's on the menu?", "Menu breadth = waste breadth.", [
      o("espresso", "Espresso drinks", "Café quality, milk waste, skill matters.", "Price +20% · cost +15% · rating +0.1", { priceFactor: 1.2, costFactor: 1.15, ratingDelta: 0.1 }, { productLabel: "espresso drink" }),
      o("cold-brew", "Cold brew & iced only", "Batch-made, low waste, summer hero, winter problem.", "Waste −0.3 · demand −5%", { wasteDelta: -0.3, demandFactor: 0.95 }, { productLabel: "cold brew" }),
      o("matcha-specialty", "Matcha & specialty", "Instagrammable, premium, ingredient cost is real.", "Price +35% · cost +25% · demand −10% · elasticity −0.2", { priceFactor: 1.35, costFactor: 1.25, demandFactor: 0.9, elasticityDelta: -0.2 }, { productLabel: "matcha drink" }),
      o("basic-drip", "Basic drip coffee", "Cheap, fast, compete with every convenience store.", "Price −35% · demand +30% · elasticity +0.3", { priceFactor: 0.65, demandFactor: 1.3, elasticityDelta: 0.3 }, { productLabel: "drip coffee" }),
    ]),
    q("spot", "Where's the stand?", "Coffee is a location business wearing a beverage costume.", [
      o("school-gate", "School / university gate", "Morning rush of broke students. Volume yes, premium no.", "Demand +30% · price −10% · fixed −$30/wk", { demandFactor: 1.3, priceFactor: 0.9, fixedAdd: -30 }, { channelLabel: "school gate stand" }),
      o("office-district", "Office district corner", "Commuter money, weekday only, permit costs.", "Demand +20% · price +10% · fixed +$50/wk", { demandFactor: 1.2, priceFactor: 1.1, fixedAdd: 50 }, { channelLabel: "office district stand" }),
      o("market", "Weekend market", "Leisure buyers, stall fee, weather roulette.", "Demand +5% · fixed +$35/wk", { demandFactor: 1.05, fixedAdd: 35 }, { channelLabel: "weekend market" }),
      o("cart-events", "Event cart (pop-ups)", "Festivals and games. Huge days, empty weeks.", "Demand +15% · waste +0.15 · fixed +$20/wk", { demandFactor: 1.15, wasteDelta: 0.15, fixedAdd: 20 }, { channelLabel: "event pop-up cart" }),
    ]),
    q("beans", "Bean sourcing?", "Taste is retention.", [
      o("commodity", "Commodity beans", "Cheap, forgettable, fine with sugar.", "Cost −25% · rating −0.2", { costFactor: 0.75, ratingDelta: -0.2 }),
      o("local-roaster", "Local roaster", "Fresh, story to tell, wholesale relationship.", "Cost +15% · rating +0.2 · price +10%", { costFactor: 1.15, ratingDelta: 0.2, priceFactor: 1.1 }),
      o("own-roast", "Roast your own", "Equipment, learning curve, best margin at scale.", "Cost −10% · fixed +$40/wk equipment · rating +0.1", { costFactor: 0.9, fixedAdd: 40, ratingDelta: 0.1 }),
    ]),
    q("loyalty", "Repeat customer play?", "Coffee is habit. Habits are annuities.", [
      o("none", "No program", "Every sale earned fresh.", "Baseline", {}),
      o("stamp-card", "Stamp card (buy 9 get 1)", "Free drink cost, real habit formation.", "Demand +12% · cost +8%", { demandFactor: 1.12, costFactor: 1.08 }),
      o("subscription", "Monthly coffee pass", "Cash up front, heavy drinkers self-select (careful).", "Demand −10% · price +15% · elasticity −0.2", { demandFactor: 0.9, priceFactor: 1.15, elasticityDelta: -0.2 }),
    ]),
  ],

  software: [
    q("product", "What do you build?", "Software margin is fake if churn eats it.", [
      o("study-tool", "Study / homework tool", "Students churn every semester, parents pay.", "Demand +15% · elasticity +0.1", { demandFactor: 1.15, elasticityDelta: 0.1 }, { productLabel: "study tool subscription" }),
      o("business-tool", "Small-business tool", "Businesses pay for time saved. Sales cycle is slow.", "Price +60% · demand −30% · elasticity −0.3", { priceFactor: 1.6, demandFactor: 0.7, elasticityDelta: -0.3 }, { productLabel: "business tool subscription" }),
      o("creator-tool", "Creator tool", "Creators are broke but loud. Virality or death.", "Demand +20% · price −20% · elasticity +0.3", { demandFactor: 1.2, priceFactor: 0.8, elasticityDelta: 0.3 }, { productLabel: "creator tool subscription" }),
      o("game", "Indie game / app", "Hit-driven. Most die, winners print.", "Demand −20% · waste +0.2 · price −30%", { demandFactor: 0.8, wasteDelta: 0.2, priceFactor: 0.7 }, { productLabel: "app purchase" }),
    ]),
    q("pricing", "Pricing model?", "Free users cost money. Paying users are the business.", [
      o("freemium", "Freemium", "Free tier spreads, 3–5% convert, servers bill you for everyone.", "Demand +40% · cost +20% · price −10%", { demandFactor: 1.4, costFactor: 1.2, priceFactor: 0.9 }),
      o("paid-only", "Paid only + trial", "Fewer users, all of them real. Marketing must convince.", "Demand −25% · price +15% · elasticity −0.2", { demandFactor: 0.75, priceFactor: 1.15, elasticityDelta: -0.2 }),
      o("one-time", "One-time purchase", "Cash now, no recurring, must keep finding new buyers.", "Price +80% · demand −35%", { priceFactor: 1.8, demandFactor: 0.65 }),
    ]),
    q("build", "How is it built/run?", "Your time is the real server cost.", [
      o("nocode", "No-code tools", "Fast launch, monthly tool bills, platform limits.", "Fixed +$30/wk tools · demand +10% (ship fast)", { fixedAdd: 30, demandFactor: 1.1 }),
      o("code-own", "Code it yourself", "Slow, free infra tier, full control.", "Fixed −$20/wk · demand −10% (slow shipping)", { fixedAdd: -20, demandFactor: 0.9 }),
      o("ai-apis", "AI API-powered", "Magic features, per-call costs scale with usage.", "Cost +35% · demand +20% · price +15%", { costFactor: 1.35, demandFactor: 1.2, priceFactor: 1.15 }),
    ]),
    q("growth", "Growth channel?", "Distribution beats product at this scale.", [
      o("tiktok", "TikTok demos", "Show, don't tell. Algorithm lottery.", "Demand +15% · elasticity +0.1", { demandFactor: 1.15, elasticityDelta: 0.1 }, { channelLabel: "TikTok demos" }),
      o("communities", "Reddit/Discord communities", "Slow trust, brutal feedback, loyal early users.", "Demand +5% · rating +0.2", { demandFactor: 1.05, ratingDelta: 0.2 }, { channelLabel: "online communities" }),
      o("app-store", "App store / Product Hunt", "Launch spike, then the chart forgets you.", "Demand +20% · cost +10% (store cut)", { demandFactor: 1.2, costFactor: 1.1 }, { channelLabel: "app stores" }),
    ]),
  ],

  fitness: [
    q("offer", "What do you coach?", "Transformation sells, workouts are free on YouTube.", [
      o("boxing", "Boxing fundamentals", "Fun, stress relief, gloves cost money.", "Demand +10% · cost +10%", { demandFactor: 1.1, costFactor: 1.1 }, { productLabel: "boxing session" }),
      o("weight-loss", "Weight-loss coaching", "Emotional purchase, results take weeks, churn risk.", "Price +20% · demand +10% · rating −0.1", { priceFactor: 1.2, demandFactor: 1.1, ratingDelta: -0.1 }, { productLabel: "coaching session" }),
      o("strength", "Strength training", "Serious lifters pay for programming and form checks.", "Price +15% · demand −5% · elasticity −0.2", { priceFactor: 1.15, demandFactor: 0.95, elasticityDelta: -0.2 }, { productLabel: "strength session" }),
      o("kids-sports", "Kids sports training", "Parents pay, schedules rule, trust is everything.", "Demand +20% · price −5% · rating +0.1", { demandFactor: 1.2, priceFactor: 0.95, ratingDelta: 0.1 }, { productLabel: "kids training session" }),
    ]),
    q("venue", "Where do sessions happen?", "Rent vs credibility.", [
      o("park", "Park / outdoor", "Free venue, weather cancellations, zero equipment.", "Fixed −$30/wk · demand −10% · waste +0.05", { fixedAdd: -30, demandFactor: 0.9, wasteDelta: 0.05 }, { channelLabel: "park sessions" }),
      o("gym-rent", "Rent gym floor space", "Real equipment, real rent, professional image.", "Demand +20% · fixed +$60/wk · rating +0.1", { demandFactor: 1.2, fixedAdd: 60, ratingDelta: 0.1 }, { channelLabel: "gym floor" }),
      o("online", "Online coaching", "Programs + check-ins. Scale beyond your hours.", "Demand +30% · price −20% · cost −15%", { demandFactor: 1.3, priceFactor: 0.8, costFactor: 0.85 }, { channelLabel: "online coaching" }),
      o("home-visits", "Home visits", "Premium convenience, travel eats the day.", "Price +35% · demand −25% · cost +15%", { priceFactor: 1.35, demandFactor: 0.75, costFactor: 1.15 }, { channelLabel: "home visits" }),
    ]),
    q("format", "Session format?", "Capacity math again.", [
      o("one-on-one", "1-on-1", "Premium, capped by your calendar.", "Price +20% · demand −20%", { priceFactor: 1.2, demandFactor: 0.8 }),
      o("group", "Group classes", "Energy, community, one hour many payments.", "Demand +45% · price −30%", { demandFactor: 1.45, priceFactor: 0.7 }),
      o("packages", "12-session packages", "Commitment = results = testimonials. Cash up front.", "Demand −10% · price +10% · elasticity −0.2", { demandFactor: 0.9, priceFactor: 1.1, elasticityDelta: -0.2 }),
    ]),
    q("proof", "How do you prove it works?", "Before/after beats ads.", [
      o("free-trial", "Free first session", "Fills slots, attracts freebie hunters.", "Demand +20% · cost +10%", { demandFactor: 1.2, costFactor: 1.1 }),
      o("transformations", "Transformation content", "Post client progress weekly. Slow, compounding trust.", "Demand +10% · rating +0.2", { demandFactor: 1.1, ratingDelta: 0.2 }),
      o("referrals", "Referral rewards", "Happy clients bring friends, you pay in free sessions.", "Demand +15% · cost +8%", { demandFactor: 1.15, costFactor: 1.08 }),
    ]),
  ],

  food: [
    q("menu", "What's the menu?", "One hero item beats ten mediocre ones.", [
      o("tacos", "Tacos", "Fast, customizable, ingredient costs swing with meat prices.", "Demand +25% · elasticity +0.1", { demandFactor: 1.25, elasticityDelta: 0.1 }, { productLabel: "taco plate" }),
      o("burgers", "Burgers", "Universal demand, beef cost is the boss fight.", "Demand +20% · cost +15%", { demandFactor: 1.2, costFactor: 1.15 }, { productLabel: "burger" }),
      o("meal-prep", "Weekly meal prep", "Pre-ordered, planned, gym crowd. No walk-up waste.", "Waste −0.5 · demand −15% · price +15%", { wasteDelta: -0.5, demandFactor: 0.85, priceFactor: 1.15 }, { productLabel: "meal-prep box" }),
      o("snacks", "Snacks & street food", "Impulse price, school-gate gold, thin margins.", "Price −40% · demand +40% · elasticity +0.3", { priceFactor: 0.6, demandFactor: 1.4, elasticityDelta: 0.3 }, { productLabel: "snack" }),
    ]),
    q("spot", "Where do you sell?", "Hungry foot traffic or nothing.", [
      o("school", "Outside school", "Captive lunch rush, price-sensitive kids.", "Demand +30% · price −10% · fixed −$25/wk", { demandFactor: 1.3, priceFactor: 0.9, fixedAdd: -25 }, { channelLabel: "school gate" }),
      o("food-truck-spot", "Rented truck spot", "Real location, real rent, permits.", "Demand +25% · fixed +$90/wk", { demandFactor: 1.25, fixedAdd: 90 }, { channelLabel: "food truck spot" }),
      o("delivery-apps", "Delivery apps only", "Apps bring orders and take 25–30%. Ghost kitchen economics.", "Demand +35% · cost +28% (app commission)", { demandFactor: 1.35, costFactor: 1.28 }, { channelLabel: "delivery apps" }),
      o("events", "Events & markets", "Big days, dead weekdays, stall fees.", "Demand +10% · fixed +$40/wk · waste +0.1", { demandFactor: 1.1, fixedAdd: 40, wasteDelta: 0.1 }, { channelLabel: "events & markets" }),
    ]),
    q("sourcing", "Ingredient sourcing?", "Food cost % is life or death.", [
      o("wholesale-market", "Wholesale market runs", "5am trips, best prices, your time is the cost.", "Cost −20% · fixed +$10/wk transport", { costFactor: 0.8, fixedAdd: 10 }),
      o("supermarket", "Supermarket", "Convenient, retail prices quietly murder margin.", "Cost +20%", { costFactor: 1.2 }),
      o("farm-direct", "Farm-direct / quality", "Story + taste, premium price, supply varies.", "Cost +25% · price +20% · rating +0.2", { costFactor: 1.25, priceFactor: 1.2, ratingDelta: 0.2 }),
    ]),
    q("ops", "Kitchen setup?", "Capacity and permits.", [
      o("home-kitchen", "Home kitchen", "Free, small batches, gray-area permits.", "Fixed −$20/wk · demand −15%", { fixedAdd: -20, demandFactor: 0.85 }),
      o("ghost-kitchen", "Ghost kitchen rental", "Licensed, scalable, rent clock ticking.", "Demand +20% · fixed +$80/wk", { demandFactor: 1.2, fixedAdd: 80 }),
    ]),
  ],

  generic: [
    q("offer", "What exactly is one sale?", "Vague offer = vague demand. Pick the shape.", [
      o("product", "A physical product", "Inventory, shipping, waste if it doesn't sell.", "Baseline product economics", {}),
      o("service", "A service (your time)", "No inventory, hours expire unsold.", "Waste +0.2 (empty slots) · cost −10%", { wasteDelta: 0.2, costFactor: 0.9 }),
      o("digital", "A digital product", "Near-zero delivery cost, piracy and free alternatives.", "Cost −30% · elasticity +0.3 · waste −0.3", { costFactor: 0.7, elasticityDelta: 0.3, wasteDelta: -0.3 }),
      o("subscription", "A subscription", "Recurring revenue, churn is the silent tax.", "Demand −15% · price +20% · elasticity −0.2", { demandFactor: 0.85, priceFactor: 1.2, elasticityDelta: -0.2 }),
    ]),
    q("channel", "Where do customers buy?", "Channel fees vs channel audience.", [
      o("in-person", "In person / local", "Trust and cash, limited geography.", "Demand −10% · cost −10%", { demandFactor: 0.9, costFactor: 0.9 }, { channelLabel: "local in-person" }),
      o("social", "Social media DMs", "Free reach, manual everything.", "Demand +10%", { demandFactor: 1.1 }, { channelLabel: "social media" }),
      o("marketplace", "Online marketplace", "Built-in buyers, 10–15% fees, price transparency.", "Demand +30% · cost +12% · elasticity +0.2", { demandFactor: 1.3, costFactor: 1.12, elasticityDelta: 0.2 }, { channelLabel: "online marketplace" }),
      o("own-site", "Your own website", "You own the customer, you buy every visitor.", "Demand −15% · fixed +$15/wk · cost −5%", { demandFactor: 0.85, fixedAdd: 15, costFactor: 0.95 }, { channelLabel: "own website" }),
    ]),
    q("positioning", "Price positioning?", "Cheap, fair, or premium — pick a lane, the market punishes the middle.", [
      o("budget", "Budget / cheapest", "Volume game, margin on life support.", "Price −25% · demand +30% · elasticity +0.3", { priceFactor: 0.75, demandFactor: 1.3, elasticityDelta: 0.3 }),
      o("fair", "Fair / market price", "Honest value, compete on quality and speed.", "Baseline", {}),
      o("premium", "Premium / best", "Fewer buyers, proud prices, quality must be real.", "Price +35% · demand −25% · cost +20% · elasticity −0.2", { priceFactor: 1.35, demandFactor: 0.75, costFactor: 1.2, elasticityDelta: -0.2 }),
    ]),
    q("growth", "Growth engine?", "How week 12 gets bigger than week 1.", [
      o("word-of-mouth", "Word of mouth", "Free, slow, trust-based.", "Demand −5% · rating +0.2", { demandFactor: 0.95, ratingDelta: 0.2 }),
      o("content", "Content / social posting", "Your face, your process, algorithm roulette.", "Demand +15% · elasticity +0.1", { demandFactor: 1.15, elasticityDelta: 0.1 }),
      o("ads", "Paid ads", "Predictable traffic, meter always running.", "Demand +20% · fixed +$35/wk", { demandFactor: 1.2, fixedAdd: 35 }),
      o("partnerships", "Partnerships / wholesale", "Other people's customers, shared margin.", "Demand +20% · price −15%", { demandFactor: 1.2, priceFactor: 0.85 }),
    ]),
  ],
};

export function branchingFor(categoryKey: string): BranchQuestion[] {
  return BRANCHING[categoryKey] ?? BRANCHING.generic;
}

export interface CombinedEffects extends BranchEffects {
  channelLabel?: string;
  productLabel?: string;
  summary: string[];
}

/** Combine selected options (by questionId -> optionId) into one effect set. */
export function combineEffects(
  categoryKey: string,
  selections: Record<string, string>,
): { effects: CombinedEffects; choices: SetupChoice[] } {
  const effects: CombinedEffects = {
    demandFactor: 1, priceFactor: 1, costFactor: 1, fixedAdd: 0,
    wasteDelta: 0, elasticityDelta: 0, ratingDelta: 0, summary: [],
  };
  const choices: SetupChoice[] = [];
  for (const question of branchingFor(categoryKey)) {
    const option =
      question.options.find((op) => op.id === selections[question.id]) ??
      question.options[0];
    choices.push({
      questionId: question.id,
      question: question.title,
      optionId: option.id,
      optionLabel: option.label,
      detail: option.detail,
    });
    const e = option.effects;
    effects.demandFactor *= e.demandFactor ?? 1;
    effects.priceFactor *= e.priceFactor ?? 1;
    effects.costFactor *= e.costFactor ?? 1;
    effects.fixedAdd += e.fixedAdd ?? 0;
    effects.wasteDelta += e.wasteDelta ?? 0;
    effects.elasticityDelta += e.elasticityDelta ?? 0;
    effects.ratingDelta += e.ratingDelta ?? 0;
    if (e.capacityCap) effects.capacityCap = Math.min(effects.capacityCap ?? Infinity, e.capacityCap);
    if (option.channelLabel) effects.channelLabel = option.channelLabel;
    if (option.productLabel) effects.productLabel = option.productLabel;
    effects.summary.push(`${option.label}: ${option.trade}`);
  }
  // Diminishing stacking: four "best" choices don't multiply into fantasy.
  // Each combined deviation is dampened, then clamped to realistic bounds.
  const dampen = (f: number, k = 0.7) => 1 + (f - 1) * k;
  effects.demandFactor = Math.min(1.7, Math.max(0.4, dampen(effects.demandFactor)));
  effects.priceFactor = Math.min(2.2, Math.max(0.45, dampen(effects.priceFactor, 0.8)));
  effects.costFactor = Math.min(1.8, Math.max(0.6, dampen(effects.costFactor, 0.85)));
  return { effects, choices };
}

export function defaultSelections(categoryKey: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const question of branchingFor(categoryKey)) out[question.id] = question.options[0].id;
  return out;
}

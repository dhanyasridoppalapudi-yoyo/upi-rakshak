import type { RiskLevel, Thresholds } from "./types";

export const ENGINE_VERSION = "1.0.0";

export const DEFAULT_THRESHOLDS: Thresholds = {
  lowMax: 25,
  cautionMax: 50,
  suspiciousMax: 75,
};

export function resolveThresholds(overrides?: Partial<Thresholds>): Thresholds {
  const merged = { ...DEFAULT_THRESHOLDS, ...overrides };
  const { lowMax, cautionMax, suspiciousMax } = merged;
  const valid =
    [lowMax, cautionMax, suspiciousMax].every((n) => Number.isFinite(n)) &&
    lowMax >= 0 &&
    lowMax < cautionMax &&
    cautionMax < suspiciousMax &&
    suspiciousMax < 100;
  if (!valid) {
    throw new RangeError(
      "Thresholds must satisfy 0 <= lowMax < cautionMax < suspiciousMax < 100.",
    );
  }
  return merged;
}

export function classifyScore(score: number, thresholds: Thresholds): RiskLevel {
  const clamped = Math.max(0, Math.min(100, score));
  if (clamped <= thresholds.lowMax) return "low";
  if (clamped <= thresholds.cautionMax) return "caution";
  if (clamped <= thresholds.suspiciousMax) return "suspicious";
  return "high";
}

/** Handles commonly issued by UPI providers. A known handle is not ownership verification. */
export const KNOWN_UPI_HANDLES: Record<string, string> = {
  ybl: "PhonePe",
  ibl: "PhonePe",
  axl: "Amazon Pay",
  apl: "Amazon Pay",
  okaxis: "Google Pay",
  oksbi: "Google Pay",
  okicici: "Google Pay",
  okhdfcbank: "Google Pay",
  paytm: "Paytm",
  ptyes: "Paytm",
  ptaxis: "Paytm",
  ptsbi: "Paytm",
  pthdfc: "Paytm",
  upi: "BHIM / UPI",
  airtel: "Airtel Payments Bank",
  axisb: "Axis Bank",
  barodampay: "Bank of Baroda",
  cnrb: "Canara Bank",
  fbl: "Federal Bank",
  idfcbank: "IDFC FIRST Bank",
  indus: "IndusInd Bank",
  jio: "Jio Payments Bank",
  kotak: "Kotak Mahindra Bank",
  mahb: "Bank of Maharashtra",
  pnb: "Punjab National Bank",
  sbi: "State Bank of India",
  unionbankofindia: "Union Bank of India",
  yesbank: "Yes Bank",
  icici: "ICICI Bank",
  hdfcbank: "HDFC Bank",
  postbank: "India Post Payments Bank",
};

/** Payment brands and the handles that belong to them. Used only for copycat detection. */
export const PAYMENT_BRAND_HANDLES: Record<string, string[]> = {
  paytm: ["paytm", "ptyes", "ptaxis", "ptsbi", "pthdfc"],
  phonepe: ["ybl", "ibl"],
  googlepay: ["okaxis", "oksbi", "okhdfcbank", "okicici"],
  gpay: ["okaxis", "oksbi", "okhdfcbank", "okicici"],
  bhim: ["upi"],
  amazonpay: ["apl", "axl"],
};

export const BANK_BRAND_WORDS = [
  "sbi",
  "hdfc",
  "icic",
  "axis",
  "kotak",
  "pnb",
  "baroda",
  "canara",
  "yesbank",
  "indusind",
];

/** Common URL shorteners. Not proof of fraud on their own. */
export const URL_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "is.gd",
  "ow.ly",
  "rb.gy",
  "cutt.ly",
  "shorturl.at",
  "tiny.cc",
  "rebrand.ly",
  "bit.do",
  "mcaf.ee",
  "t.ly",
  "s.id",
  "lnkd.in",
  "cli.gs",
  "soo.gd",
  "amzn.to",
  "fkrt.it",
  "wa.link",
]);

/** TLDs that appear often in spam. Weighted low because legitimate sites use them too. */
export const SUSPICIOUS_TLDS = new Set([
  "xyz",
  "top",
  "link",
  "club",
  "site",
  "online",
  "live",
  "info",
  "biz",
  "click",
  "icu",
  "vip",
  "win",
  "bid",
  "loan",
  "work",
  "support",
  "help",
  "tk",
  "ml",
  "ga",
  "cf",
  "gq",
  "sbs",
  "cyou",
  "rest",
  "buzz",
  "monster",
  "quest",
  "shop",
  "store",
  "website",
  "space",
  "fun",
  "life",
  "world",
  "today",
  "email",
  "tech",
  "cloud",
  "digital",
  "pw",
  "pro",
  "cc",
]);

/**
 * Official domains for well-known Indian brands. A domain that contains a brand
 * word but is not on its list is flagged as a look-alike, not as confirmed fraud.
 */
export const BRAND_DOMAINS: Record<string, string[]> = {
  sbi: [
    "sbi.co.in",
    "onlinesbi.sbi",
    "onlinesbi.com",
    "sbiyono.sbi",
    "sbicard.com",
    "sbisecurities.in",
    "sbimf.com",
    "sbilife.co.in",
    "sbigeneral.in",
  ],
  statebank: ["sbi.co.in", "onlinesbi.sbi", "onlinesbi.com", "sbiyono.sbi"],
  hdfc: ["hdfcbank.com", "hdfcsec.com", "hdfclife.com", "hdfcbank.bank.in"],
  icici: ["icicibank.com", "icicidirect.com", "iciciprulife.com", "icicilombard.com"],
  axis: ["axisbank.com", "axismaxlife.com", "axisbank.bank.in"],
  kotak: ["kotak.com", "kotakbank.bank.in"],
  pnb: ["pnbindia.in", "pnb.bank.in"],
  paytm: ["paytm.com", "paytmbank.com", "paytmmall.com"],
  phonepe: ["phonepe.com"],
  googlepay: ["pay.google.com", "google.com"],
  gpay: ["pay.google.com", "google.com"],
  bhim: ["bhimupi.org.in"],
  npci: ["npci.org.in"],
  amazon: ["amazon.in", "amazon.com", "amazonpay.in"],
  flipkart: ["flipkart.com", "fkrt.it"],
  irctc: ["irctc.co.in", "irctc.com", "irctc.in"],
  epfo: ["epfindia.gov.in"],
  uidai: ["uidai.gov.in"],
  aadhaar: ["uidai.gov.in"],
  incometax: ["incometax.gov.in", "incometaxindia.gov.in"],
  gst: ["gst.gov.in"],
  indiapost: ["indiapost.gov.in"],
  airtel: ["airtel.in", "airtel.com", "airtelbank.com", "airtelpaymentsbank.com"],
  jio: ["jio.com", "myjio.com", "jiocinema.com", "jiohotstar.com"],
  vodafoneidea: ["vodafoneidea.com", "myvi.in"],
  myvi: ["myvi.in"],
};

export const OFFICIAL_GOV_SUFFIXES = [".gov.in", ".nic.in", ".bank.in", "rbi.org.in"];

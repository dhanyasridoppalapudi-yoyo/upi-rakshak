import {
  BRAND_DOMAINS,
  OFFICIAL_GOV_SUFFIXES,
  SUSPICIOUS_TLDS,
  URL_SHORTENERS,
} from "./config";

export interface ExtractedUrl {
  raw: string;
  normalized: string;
  hostname: string;
  tld: string;
  isShortener: boolean;
  isIp: boolean;
  hasUserInfo: boolean;
  isPunycode: boolean;
  isOfficial: boolean;
  lookalikeBrand?: string;
  suspiciousTld: boolean;
  redirectParam: boolean;
}

const BARE_TLDS = Array.from(
  new Set([
    ...SUSPICIOUS_TLDS,
    ...Object.values(BRAND_DOMAINS).flat().map((d) => d.split(".").pop() ?? ""),
    "com",
    "in",
    "org",
    "net",
    "co",
    "io",
    "app",
    "gov",
    "nic",
    "bank",
    "sbi",
    "edu",
    "me",
    "ly",
    "gl",
    "be",
    "name",
    "news",
  ]),
)
  .filter((t) => /^[a-z]{2,12}$/.test(t))
  .sort((a, b) => b.length - a.length);

const SCHEME_URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi;
const BARE_URL_RE = new RegExp(
  `(?<![@\\w.-])(?:www\\.)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:${BARE_TLDS.join("|")})(?::\\d{1,5})?(?:\\/[^\\s<>"']*)?`,
  "gi",
);

const REDIRECT_KEYS = new Set([
  "url",
  "redirect",
  "redirect_uri",
  "redirect_url",
  "next",
  "goto",
  "to",
  "target",
  "link",
  "dest",
  "destination",
  "r",
  "u",
]);

const TRAILING_PUNCTUATION = /[.,;:!?)\]}<>"']+$/g;

function cleanRaw(raw: string): string {
  return raw.replace(TRAILING_PUNCTUATION, "");
}

function hostMatchesDomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function findOfficialDomain(hostname: string): string | undefined {
  for (const domains of Object.values(BRAND_DOMAINS)) {
    for (const domain of domains) {
      if (hostMatchesDomain(hostname, domain)) return domain;
    }
  }
  return undefined;
}

function findLookalikeBrand(hostname: string): string | undefined {
  const labels = hostname.split(".");
  for (const [brand, officialDomains] of Object.entries(BRAND_DOMAINS)) {
    if (officialDomains.some((d) => hostMatchesDomain(hostname, d))) continue;
    const hit = labels.some(
      (label) => label === brand || label.startsWith(brand) || label.endsWith(brand),
    );
    if (hit) return brand;
  }
  return undefined;
}

export function inspectUrl(rawInput: string): ExtractedUrl | null {
  const raw = cleanRaw(rawInput.trim());
  if (!raw) return null;
  const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(normalized);
  } catch {
    return null;
  }
  if (!url.hostname || (!url.hostname.includes(".") && !url.hostname.startsWith("["))) {
    return null;
  }

  const hostname = url.hostname.toLowerCase();
  const labels = hostname.split(".");
  const tld = labels[labels.length - 1] ?? "";
  const officialBrandDomain = findOfficialDomain(hostname);
  const isGov = OFFICIAL_GOV_SUFFIXES.some((suffix) =>
    suffix.startsWith(".") ? hostname.endsWith(suffix) : hostMatchesDomain(hostname, suffix),
  );
  const isIp =
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
    /^\[[0-9a-f:]+\]$/i.test(hostname) ||
    /^(?:0x[0-9a-f]+|\d+)$/i.test(hostname) ||
    /\.(?:nip\.io|sslip\.io|xip\.io)$/i.test(hostname);

  const hasUserInfo =
    Boolean(url.username || url.password) ||
    /^https?:\/\/[^/?#\s]*@/i.test(normalized);

  let redirectParam = false;
  for (const [key, value] of url.searchParams.entries()) {
    if (!REDIRECT_KEYS.has(key.toLowerCase())) continue;
    const decoded = value.toLowerCase();
    if (
      decoded.includes("http://") ||
      decoded.includes("https://") ||
      decoded.includes("//") ||
      /^[a-z0-9-]+\.[a-z]{2,}/.test(decoded)
    ) {
      redirectParam = true;
      break;
    }
  }
  if (
    !redirectParam &&
    /^\/(?:redirect|out|go|r)(?:\/|$)/i.test(url.pathname) &&
    url.search.length > 1
  ) {
    redirectParam = true;
  }

  return {
    raw,
    normalized,
    hostname,
    tld,
    isShortener: URL_SHORTENERS.has(hostname),
    isIp,
    hasUserInfo,
    isPunycode: hostname.includes("xn--"),
    isOfficial: Boolean(officialBrandDomain) || isGov,
    lookalikeBrand: findLookalikeBrand(hostname),
    suspiciousTld: SUSPICIOUS_TLDS.has(tld),
    redirectParam,
  };
}

/**
 * Extracts http(s) URLs and bare domains with common TLDs from text.
 * Email addresses and plain numbers are not treated as links.
 */
export function extractUrls(text: string): ExtractedUrl[] {
  const found = new Map<string, ExtractedUrl>();
  const masked = text.replace(SCHEME_URL_RE, (match) => {
    const cleaned = cleanRaw(match);
    const info = inspectUrl(cleaned);
    if (info) found.set(info.raw.toLowerCase(), info);
    return " ".repeat(match.length);
  });

  BARE_URL_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = BARE_URL_RE.exec(masked)) !== null) {
    const raw = cleanRaw(match[0]);
    if (!raw || raw.length < 4) continue;
    const info = inspectUrl(raw);
    if (info) found.set(info.raw.toLowerCase(), info);
  }
  return Array.from(found.values());
}

export function hasNonOfficialUrl(urls: ExtractedUrl[]): boolean {
  return urls.some((u) => !u.isOfficial);
}

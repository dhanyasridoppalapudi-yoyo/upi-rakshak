import {
  BANK_BRAND_WORDS,
  KNOWN_UPI_HANDLES,
  PAYMENT_BRAND_HANDLES,
} from "./config";

export interface UpiIdInfo {
  raw: string;
  valid: boolean;
  normalized: string;
  localPart: string;
  handle: string;
  knownHandle: boolean;
  provider?: string;
  lookalikeHandle: boolean;
  closestHandle?: string;
  brandCopycat?: string;
}

const UPI_ID_RE = /^[a-z0-9][a-z0-9._-]{1,99}@[a-z][a-z0-9]{1,31}$/i;
const UPI_ID_TEXT_RE = /(?<![a-z0-9._%+-])([a-z0-9][a-z0-9._-]{1,99}@[a-z][a-z0-9]{1,31})(?![a-z0-9.-])/gi;
const SERVICE_WORDS = /(support|help|care|kyc|refund|official|verify|update|service|bank|payment|payments|customercare)/i;

export function normaliseUpiId(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUpiId(raw: string): boolean {
  return UPI_ID_RE.test(normaliseUpiId(raw));
}

/** Damerau-Levenshtein distance (optimal string alignment), used for short handles. */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) d[i][0] = i;
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

function findBrandCopycat(localPart: string, handle: string): string | undefined {
  const local = localPart.toLowerCase();
  const hasServiceWord = SERVICE_WORDS.test(local);

  for (const [brand, handles] of Object.entries(PAYMENT_BRAND_HANDLES)) {
    if (!local.includes(brand)) continue;
    if (!(local.startsWith(brand) || hasServiceWord)) continue;
    if (!handles.includes(handle)) return brand;
  }
  for (const brand of BANK_BRAND_WORDS) {
    if (local.includes(brand) && hasServiceWord) return brand;
  }
  return undefined;
}

export function inspectUpiId(raw: string): UpiIdInfo {
  const normalized = normaliseUpiId(raw);
  const base: UpiIdInfo = {
    raw,
    valid: false,
    normalized,
    localPart: "",
    handle: "",
    knownHandle: false,
    lookalikeHandle: false,
  };
  if (!UPI_ID_RE.test(normalized)) return base;

  const at = normalized.lastIndexOf("@");
  const localPart = normalized.slice(0, at);
  const handle = normalized.slice(at + 1);
  const provider = KNOWN_UPI_HANDLES[handle];
  const knownHandle = Boolean(provider);

  let lookalikeHandle = false;
  let closestHandle: string | undefined;
  if (!knownHandle) {
    let bestDistance = 2;
    for (const known of Object.keys(KNOWN_UPI_HANDLES)) {
      if (Math.abs(known.length - handle.length) > 1) continue;
      const distance = editDistance(handle, known);
      if (distance === 1 && distance < bestDistance) {
        bestDistance = distance;
        closestHandle = known;
      }
    }
    lookalikeHandle = Boolean(closestHandle);
  }

  const brandCopycat = findBrandCopycat(localPart, handle);

  return {
    raw,
    valid: true,
    normalized,
    localPart,
    handle,
    knownHandle,
    provider,
    lookalikeHandle,
    closestHandle,
    brandCopycat,
  };
}

export function extractUpiIds(text: string): string[] {
  const ids = new Set<string>();
  UPI_ID_TEXT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = UPI_ID_TEXT_RE.exec(text)) !== null) {
    const id = normaliseUpiId(match[1]);
    if (isValidUpiId(id)) ids.add(id);
  }
  return Array.from(ids);
}

export function hasUpiHandleWarning(info: UpiIdInfo): boolean {
  return info.valid && (info.lookalikeHandle || Boolean(info.brandCopycat));
}

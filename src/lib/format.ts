import type { QrDetails } from "../engine";

function localeFor(lang: string): string {
  const map: Record<string, string> = {
    en: "en-IN",
    hi: "hi-IN",
    te: "te-IN",
    ta: "ta-IN",
    kn: "kn-IN",
    ml: "ml-IN",
    bn: "bn-IN",
    mr: "mr-IN",
    gu: "gu-IN",
    pa: "pa-IN",
    or: "or-IN",
    as: "as-IN",
    ur: "ur-IN",
    ne: "ne-IN",
  };
  return map[lang] ?? "en-IN";
}

export function formatNumber(value: number, lang: string): string {
  try {
    return new Intl.NumberFormat(localeFor(lang)).format(value);
  } catch {
    return String(value);
  }
}

export function formatDateTime(iso: string, lang: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(localeFor(lang), {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  } catch {
    return date.toLocaleString("en-IN");
  }
}

export function formatDateOnly(dateString: string, lang: string): string {
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateString;
  try {
    return new Intl.DateTimeFormat(localeFor(lang), {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return dateString;
  }
}

export function formatShortDay(dateString: string, lang: string): string {
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateString;
  try {
    return new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "short" }).format(date);
  } catch {
    return dateString;
  }
}

export function formatMoney(amount: number, currency: string | undefined, lang: string): string {
  const number = new Intl.NumberFormat(localeFor(lang), { maximumFractionDigits: 2 }).format(amount);
  const code = (currency ?? "INR").toUpperCase();
  return code === "INR" ? `₹${number}` : `${code} ${number}`;
}

export function formatQrAmount(qr: QrDetails, amount: number | undefined, lang: string): string {
  if (amount === undefined) return "";
  return formatMoney(amount, qr.currency, lang);
}

export function todayLocalIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

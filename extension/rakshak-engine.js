"use strict";
var RakshakEngine = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/extension/engineEntry.ts
  var engineEntry_exports = {};
  __export(engineEntry_exports, {
    analyzeMessage: () => analyzeMessage,
    label: () => label
  });

  // src/engine/config.ts
  var ENGINE_VERSION = "1.0.0";
  var DEFAULT_THRESHOLDS = {
    lowMax: 25,
    cautionMax: 50,
    suspiciousMax: 75
  };
  function resolveThresholds(overrides) {
    const merged = { ...DEFAULT_THRESHOLDS, ...overrides };
    const { lowMax, cautionMax, suspiciousMax } = merged;
    const valid = [lowMax, cautionMax, suspiciousMax].every((n) => Number.isFinite(n)) && lowMax >= 0 && lowMax < cautionMax && cautionMax < suspiciousMax && suspiciousMax < 100;
    if (!valid) {
      throw new RangeError(
        "Thresholds must satisfy 0 <= lowMax < cautionMax < suspiciousMax < 100."
      );
    }
    return merged;
  }
  function classifyScore(score, thresholds) {
    const clamped = Math.max(0, Math.min(100, score));
    if (clamped <= thresholds.lowMax) return "low";
    if (clamped <= thresholds.cautionMax) return "caution";
    if (clamped <= thresholds.suspiciousMax) return "suspicious";
    return "high";
  }
  var KNOWN_UPI_HANDLES = {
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
    postbank: "India Post Payments Bank"
  };
  var PAYMENT_BRAND_HANDLES = {
    paytm: ["paytm", "ptyes", "ptaxis", "ptsbi", "pthdfc"],
    phonepe: ["ybl", "ibl"],
    googlepay: ["okaxis", "oksbi", "okhdfcbank", "okicici"],
    gpay: ["okaxis", "oksbi", "okhdfcbank", "okicici"],
    bhim: ["upi"],
    amazonpay: ["apl", "axl"]
  };
  var BANK_BRAND_WORDS = [
    "sbi",
    "hdfc",
    "icic",
    "axis",
    "kotak",
    "pnb",
    "baroda",
    "canara",
    "yesbank",
    "indusind"
  ];
  var URL_SHORTENERS = /* @__PURE__ */ new Set([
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
    "wa.link"
  ]);
  var SUSPICIOUS_TLDS = /* @__PURE__ */ new Set([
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
    "cc"
  ]);
  var BRAND_DOMAINS = {
    sbi: [
      "sbi.co.in",
      "onlinesbi.sbi",
      "onlinesbi.com",
      "sbiyono.sbi",
      "sbicard.com",
      "sbisecurities.in",
      "sbimf.com",
      "sbilife.co.in",
      "sbigeneral.in"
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
    myvi: ["myvi.in"]
  };
  var OFFICIAL_GOV_SUFFIXES = [".gov.in", ".nic.in", ".bank.in", "rbi.org.in"];

  // src/engine/urls.ts
  var BARE_TLDS = Array.from(
    /* @__PURE__ */ new Set([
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
      "news"
    ])
  ).filter((t) => /^[a-z]{2,12}$/.test(t)).sort((a, b) => b.length - a.length);
  var SCHEME_URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi;
  var BARE_URL_RE = new RegExp(
    `(?<![@\\w.-])(?:www\\.)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:${BARE_TLDS.join("|")})(?::\\d{1,5})?(?:\\/[^\\s<>"']*)?`,
    "gi"
  );
  var REDIRECT_KEYS = /* @__PURE__ */ new Set([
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
    "u"
  ]);
  var TRAILING_PUNCTUATION = /[.,;:!?)\]}<>"']+$/g;
  function cleanRaw(raw) {
    return raw.replace(TRAILING_PUNCTUATION, "");
  }
  function hostMatchesDomain(hostname, domain) {
    return hostname === domain || hostname.endsWith(`.${domain}`);
  }
  function findOfficialDomain(hostname) {
    for (const domains of Object.values(BRAND_DOMAINS)) {
      for (const domain of domains) {
        if (hostMatchesDomain(hostname, domain)) return domain;
      }
    }
    return void 0;
  }
  function findLookalikeBrand(hostname) {
    const labels = hostname.split(".");
    for (const [brand, officialDomains] of Object.entries(BRAND_DOMAINS)) {
      if (officialDomains.some((d) => hostMatchesDomain(hostname, d))) continue;
      const hit = labels.some(
        (label2) => label2 === brand || label2.startsWith(brand) || label2.endsWith(brand)
      );
      if (hit) return brand;
    }
    return void 0;
  }
  function inspectUrl(rawInput) {
    const raw = cleanRaw(rawInput.trim());
    if (!raw) return null;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    let url;
    try {
      url = new URL(normalized);
    } catch {
      return null;
    }
    if (!url.hostname || !url.hostname.includes(".") && !url.hostname.startsWith("[")) {
      return null;
    }
    const hostname = url.hostname.toLowerCase();
    const labels = hostname.split(".");
    const tld = labels[labels.length - 1] ?? "";
    const officialBrandDomain = findOfficialDomain(hostname);
    const isGov = OFFICIAL_GOV_SUFFIXES.some(
      (suffix) => suffix.startsWith(".") ? hostname.endsWith(suffix) : hostMatchesDomain(hostname, suffix)
    );
    const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || /^\[[0-9a-f:]+\]$/i.test(hostname) || /^(?:0x[0-9a-f]+|\d+)$/i.test(hostname) || /\.(?:nip\.io|sslip\.io|xip\.io)$/i.test(hostname);
    const hasUserInfo = Boolean(url.username || url.password) || /^https?:\/\/[^/?#\s]*@/i.test(normalized);
    let redirectParam = false;
    for (const [key, value] of url.searchParams.entries()) {
      if (!REDIRECT_KEYS.has(key.toLowerCase())) continue;
      const decoded = value.toLowerCase();
      if (decoded.includes("http://") || decoded.includes("https://") || decoded.includes("//") || /^[a-z0-9-]+\.[a-z]{2,}/.test(decoded)) {
        redirectParam = true;
        break;
      }
    }
    if (!redirectParam && /^\/(?:redirect|out|go|r)(?:\/|$)/i.test(url.pathname) && url.search.length > 1) {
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
      redirectParam
    };
  }
  function extractUrls(text) {
    const found = /* @__PURE__ */ new Map();
    const masked = text.replace(SCHEME_URL_RE, (match2) => {
      const cleaned = cleanRaw(match2);
      const info = inspectUrl(cleaned);
      if (info) found.set(info.raw.toLowerCase(), info);
      return " ".repeat(match2.length);
    });
    BARE_URL_RE.lastIndex = 0;
    let match;
    while ((match = BARE_URL_RE.exec(masked)) !== null) {
      const raw = cleanRaw(match[0]);
      if (!raw || raw.length < 4) continue;
      const info = inspectUrl(raw);
      if (info) found.set(info.raw.toLowerCase(), info);
    }
    return Array.from(found.values());
  }
  function hasNonOfficialUrl(urls) {
    return urls.some((u) => !u.isOfficial);
  }

  // src/engine/upi.ts
  var UPI_ID_RE = /^[a-z0-9][a-z0-9._-]{1,99}@[a-z][a-z0-9]{1,31}$/i;
  var UPI_ID_TEXT_RE = /(?<![a-z0-9._%+-])([a-z0-9][a-z0-9._-]{1,99}@[a-z][a-z0-9]{1,31})(?![a-z0-9.-])/gi;
  var SERVICE_WORDS = /(support|help|care|kyc|refund|official|verify|update|service|bank|payment|payments|customercare)/i;
  function normaliseUpiId(raw) {
    return raw.trim().toLowerCase();
  }
  function isValidUpiId(raw) {
    return UPI_ID_RE.test(normaliseUpiId(raw));
  }
  function editDistance(a, b) {
    const rows = a.length + 1;
    const cols = b.length + 1;
    const d = Array.from({ length: rows }, () => new Array(cols).fill(0));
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
  function findBrandCopycat(localPart, handle) {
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
    return void 0;
  }
  function inspectUpiId(raw) {
    const normalized = normaliseUpiId(raw);
    const base = {
      raw,
      valid: false,
      normalized,
      localPart: "",
      handle: "",
      knownHandle: false,
      lookalikeHandle: false
    };
    if (!UPI_ID_RE.test(normalized)) return base;
    const at = normalized.lastIndexOf("@");
    const localPart = normalized.slice(0, at);
    const handle = normalized.slice(at + 1);
    const provider = KNOWN_UPI_HANDLES[handle];
    const knownHandle = Boolean(provider);
    let lookalikeHandle = false;
    let closestHandle;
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
      brandCopycat
    };
  }
  function extractUpiIds(text) {
    const ids = /* @__PURE__ */ new Set();
    UPI_ID_TEXT_RE.lastIndex = 0;
    let match;
    while ((match = UPI_ID_TEXT_RE.exec(text)) !== null) {
      const id = normaliseUpiId(match[1]);
      if (isValidUpiId(id)) ids.add(id);
    }
    return Array.from(ids);
  }
  function hasUpiHandleWarning(info) {
    return info.valid && (info.lookalikeHandle || Boolean(info.brandCopycat));
  }

  // src/engine/rules.ts
  var NEGATION_RE = /\b(?:not|never|no need|don'?t|doesn'?t|does not|is not|isn'?t|won'?t|will not|cannot|can'?t)\b|नहीं|मत\b|कभी न|వద్దు|కాదు|లేదు|ఎప్పటికీ/iu;
  function isNegatedMatch(text, index, matchText) {
    const beforeChunk = text.slice(Math.max(0, index - 60), index);
    const boundary = Math.max(
      beforeChunk.lastIndexOf("."),
      beforeChunk.lastIndexOf("!"),
      beforeChunk.lastIndexOf("?"),
      beforeChunk.lastIndexOf("\n"),
      beforeChunk.lastIndexOf("\u0964")
    );
    const before = boundary >= 0 ? beforeChunk.slice(boundary + 1) : beforeChunk;
    const afterChunk = text.slice(index + matchText.length, index + matchText.length + 30);
    const afterBoundary = afterChunk.search(/[.!?\n।]/);
    const after = afterBoundary >= 0 ? afterChunk.slice(0, afterBoundary) : afterChunk;
    return NEGATION_RE.test(`${before} ${matchText} ${after}`);
  }
  var TEXT_RULES = [
    // ---------- A. Urgency ----------
    {
      id: "urgency_electricity_disconnect",
      indicator: "urgency",
      scamType: "electricity_scam",
      weight: 24,
      checkNegation: true,
      patterns: [
        /(?:electricity|power supply|electric connection|power connection).{0,40}(?:disconnect|disconnection|cut off|shut off|will be cut)/gisu,
        /(?:disconnect|disconnection|cut off|shut off).{0,40}(?:electricity|power supply|electric connection|power connection)/gisu,
        /(?:bijli|vidyut|बिजली|विद्युत).{0,35}(?:kat jayegi|kat di jayegi|cut ho jayegi|band kar diya jayega|band ho jayegi|काट दी जाएगी|काट दिया जाएगा|बंद कर दिया जाएगा|बंद हो जाएगी|विच्छेद)/gisu,
        /(?:కరెంట్|విద్యుత్|పవర్).{0,35}(?:కట్ చేయ|నిలిపివేయ|విచ్ఛేదించ|కట్ అవుతుంది|నిలిచిపోతుంది)/gisu
      ]
    },
    {
      id: "urgency_account_block",
      indicator: "urgency",
      scamType: "fake_kyc",
      weight: 14,
      group: "account_threat",
      checkNegation: true,
      patterns: [
        /(?:account|a\/c|खाता|ఖాతా).{0,30}(?:will be|is going to be|has been|may be|will get)\s+(?:blocked|suspended|deactivated|frozen|closed)/gisu,
        /(?:account|a\/c|खाता|ఖాతా).{0,20}(?:block|suspend|freeze|deactivate)\s+(?:ho jayega|ho jaega|ho jayegi|hone wala|हो जाएगा|हो जाएगी|होతುంది|అవుతుంది)/gisu,
        /(?:block|suspend|deactivate|freeze|close)\s+(?:your|the)\s+(?:bank\s+)?(?:account|a\/c)/gisu,
        /(?:खाता|ఖాతా).{0,20}(?:बंद हो|ब्लॉक हो|सस्पेंड हो|फ्रीज हो|निलंबित हो|నిలిపివేయబడ|బ్లాక్ అవ|మూసివేయబడ)/gisu
      ]
    },
    {
      id: "urgency_immediate_payment",
      indicator: "urgency",
      scamType: "suspicious_payment_request",
      weight: 12,
      patterns: [
        /(?:pay|payment|transfer|send|भुगतान|चुकाएं|चुकाना|भेजें|చెల్లించండి|పంపండి).{0,35}(?:immediately|right now|at once|within \d+ (?:minutes|mins|hours)|turant|abhi|तुरंत|अभी|వెంటనే|ఇప్పుడే)/gisu,
        /(?:immediately|turant|तुरंत|వెంటనే).{0,18}(?:pay|payment|transfer|भुगतान|चुकाएं|चुकाना|చెల్లించండి)/gisu,
        /within (?:10|15|20|30|60|\d+) ?(?:minutes|mins|hours).{0,25}(?:pay|payment|update|complete|block|disconnect)/gisu
      ]
    },
    {
      id: "urgency_last_warning",
      indicator: "urgency",
      scamType: "suspicious_payment_request",
      weight: 8,
      patterns: [
        /(?:last|final) (?:warning|notice|reminder|chance)/gisu,
        /(?:aakhri|aantim|अंतिम|आखिरी) (?:warning|chetavni|चेतावनी|मौका)/gisu,
        /(?:చివరి|ఆఖరి) (?:హెచ్చరిక|అవకాశం)/gisu,
        /only (?:one|1) chance|act now/gisu
      ]
    },
    {
      id: "urgency_kyc_today",
      indicator: "urgency",
      scamType: "fake_kyc",
      weight: 12,
      group: "kyc_deadline",
      patterns: [
        /(?:kyc|केवाईसी|केवायसी|కేవైసీ|కెవైసీ).{0,35}(?:today|immediately|now|within \d+ (?:hours|minutes|days)|aaj hi|abhi|turant|आज ही|तुरंत|अभी|ఈరోజే|ఈ రోజే|తక్షణం|వెంటనే|ఇప్పుడే)/gisu,
        /(?:today|aaj hi|आज ही|ఈరోజే|ఈ రోజే).{0,25}(?:kyc|केवाईसी|కేవైసీ)/gisu
      ]
    },
    {
      id: "urgency_limited_offer",
      indicator: "urgency",
      scamType: "limited_offer",
      weight: 6,
      patterns: [
        /limited time offer|offer (?:ends|expires|valid) (?:today|tonight|soon)|only (?:today|for today)|first \d+ (?:users|customers|people)|hurry/gisu,
        /सीमित समय|आज ही खत्म|ఈరోజే ముగుస్తుంది|పరిమిత సమయం|तुरंत खरीदें|ఇప్పుడే కొనండి/gisu
      ]
    },
    // ---------- B. Fake KYC and credential theft ----------
    {
      id: "fake_kyc_suspension_threat",
      indicator: "fake_kyc",
      scamType: "fake_kyc",
      weight: 16,
      group: "account_threat",
      checkNegation: true,
      patterns: [
        /(?:kyc|केवाईसी|केवायसी|కేవైసీ|కెవైసీ).{0,120}(?:account|a\/c|खाता|ఖాతా).{0,40}(?:suspend|block|clos|deactivat|freez|बंद|ब्लॉक|सस्पेंड|निलंबित|నిలిపివే|బ్లాక్|మూసివే)/gisu,
        /(?:account|a\/c|खाता|ఖాతా).{0,40}(?:suspend|block|clos|deactivat|freez|बंद|ब्लॉक|सस्पेंड|निलंबित|నిలిపివే|బ్లాక్|మూసివే).{0,120}(?:kyc|केवाईसी|కేవైసీ)/gisu,
        /(?:kyc|केवाईसी|కేవైసీ).{0,80}(?:suspended|blocked|freeze|deactivated|बंद हो|ब्लॉक हो|निलंबित|నిలిపివేయ|బ్లాక్)/gisu
      ]
    },
    {
      id: "fake_kyc_request",
      indicator: "fake_kyc",
      scamType: "fake_kyc",
      weight: 10,
      checkNegation: true,
      patterns: [
        /(?:update|complete|verify|re-?verify|finish|submit|link|activate|अपडेट|पूरा|सत्यापित|నవీకరించ|పూర్తి|ధృవీకరించ).{0,25}(?:your |the |अपना |अपनी )?(?:kyc|know your customer|केवाईसी|केवायसी|కేవైసీ|కెవైసీ)/gisu,
        /(?:kyc|know your customer|केवाईसी|केवायसी|కేవైసీ|కెవైసీ).{0,25}(?:pending|expired|expiring|incomplete|not complete|not updated|needs? (?:update|verification)|अपूर्ण|लंबित|समाप्त|పెండింగ్|గడువు|అసంపూర్ణ)/gisu,
        /(?:kyc|केवाईसी|కేవైసీ).{0,20}(?:update|verification|verify|अपडेट|सत्यापन|నవీకరణ|ధృవీకరణ).{0,15}(?:required|needed|pending|आवश्यक|जरूरी|అవసరం)/gisu
      ]
    },
    {
      id: "credential_otp_request",
      indicator: "fake_kyc",
      scamType: "otp_pin_theft",
      weight: 52,
      group: "otp_request",
      checkNegation: true,
      patterns: [
        /(?:share|send|tell|give|forward|provide|read out|reveal|disclose|bhejo|batao|bhej do|bata do|भेजें|बताएं|बताइए|साझा करें|डालें|చెప్పండి|పంపండి|ఇవ్వండి|పంచుకోండి).{0,35}(?:otp|one[- ]time password|verification code|ओटीपी|వెరిఫికేషన్ కోడ్)/gisu,
        /(?:otp|one[- ]time password|verification code|ओटीपी|వెరిఫికేషన్ కోడ్).{0,22}(?:share|send|tell|give|forward|provide|bhejo|batao|bhej do|bata do|भेजें|बताएं|साझा|डालें|పంపండి|చెప్పండి|ఇవ్వండి|పంచుకోండి)/gisu,
        /(?:otp|ओटीपी|వెరిఫికేషన్ కోడ్)\s*(?:is|:|-|=|है|అనేది)?\s*\d{4,8}.{0,25}(?:share|send|bhejo|batao|भेजें|बताएं|పంపండి|చెప్పండి)/gisu
      ]
    },
    {
      id: "payment_pin_for_receiving",
      indicator: "payment_fraud",
      scamType: "fake_refund_qr",
      weight: 55,
      group: "upi_pin_request",
      checkNegation: true,
      patterns: [
        /(?:enter|type|submit|share|send|tell|give|provide|daalo|bhejo|batao|डालें|बताएं|साझा|పంపండి|చెప్పండి|ఇవ్వండి|నమోదు చేయండి).{0,35}(?:upi[\s-]?pin|m-?pin|m pin|pin|पिन|పిన్)(?!\s*code).{0,50}(?:receive|refund|credit|get (?:money|the money|cashback)|paise|पैसे|रिफंड|वापस|प्राप्त|డబ్బు|నగదు|రీఫండ్|పొందడానికి|తిరిగి)/gisu,
        /(?:receive|refund|credit|paise|पैसे|रिफंड|वापस|డబ్బు|నగదు|రీఫండ్|పొందడానికి|తిరిగి).{0,50}(?:upi[\s-]?pin|m-?pin|pin|पिन|పిన్)(?!\s*code).{0,25}(?:enter|share|send|daalo|bhejo|डालें|बताएं|పంపండి|ఇవ్వండి|నమోదు)/gisu
      ]
    },
    {
      id: "credential_upi_pin_share",
      indicator: "fake_kyc",
      scamType: "otp_pin_theft",
      weight: 52,
      group: "upi_pin_request",
      checkNegation: true,
      patterns: [
        /(?:share|send|tell|give|forward|provide|reveal|disclose|bhejo|batao|bhej do|bata do|भेजें|बताएं|बताइए|साझा करें|पంపండి|చెప్పండి|ఇవ్వండి|పంచుకోండి).{0,30}(?:upi[\s-]?pin|m-?pin|m pin|(?:your|the|apna|apni)\s+pin|(?:यूपीआई|यू पी आई)\s*पिन|(?:अपना|अपनी)\s*पिन|pin|पिन|పిన్)(?!\s*code)/gisu,
        /(?:upi[\s-]?pin|m-?pin|pin|पिन|పిన్)(?!\s*code).{0,25}(?:share|send|tell|give|bhejo|batao|भेजें|बताएं|साझा|పంపండి|చెప్పండి|ఇవ్వండి|పంచుకోండి)/gisu
      ]
    },
    {
      id: "credential_upi_pin_enter",
      indicator: "fake_kyc",
      scamType: "otp_pin_theft",
      weight: 24,
      group: "upi_pin_request",
      checkNegation: true,
      patterns: [
        /(?:enter|type|submit|input|daalo|daal do|डालें|डाल दें|నమోదు చేయండి|ఎంటర్ చేయండి).{0,25}(?:upi[\s-]?pin|m-?pin|m pin|(?:your|the|apna|apni)\s+pin|(?:यूपीआई|यू पी आई)\s*पिन|(?:अपना|अपनी)\s*पिन|pin|पिन|పిన్)(?!\s*code)/gisu,
        /(?:upi[\s-]?pin|m-?pin|pin|पिन|పిన్)(?!\s*code).{0,20}(?:enter|type|submit|daalo|डालें|నమోదు)/gisu
      ]
    },
    {
      id: "credential_bank_details_request",
      indicator: "fake_kyc",
      scamType: "otp_pin_theft",
      weight: 52,
      group: "bank_credentials",
      checkNegation: true,
      patterns: [
        /(?:share|send|tell|give|forward|provide|reveal|disclose|bhejo|batao|भेजें|बताएं|साझा|पంపండి|చెప్పండి|ఇవ్వండి).{0,35}(?:net ?banking (?:password|login|credentials)|internet banking (?:password|login)|banking password|debit card (?:number|details)|credit card (?:number|details|cvv)|cvv|atm pin|card pin|username and password|login (?:id|details) and password|नेट बैंकिंग.{0,15}(?:पासवर्ड|लॉगिन)|इंटरनेट बैंकिंग.{0,15}पासवर्ड|एटीएम पिन|सीवीवी|कार्ड पिन|నెట్ ?బ్యాంకింగ్.{0,20}(?:పాస్‌వర్డ్|లాగిన్)|ఇంటర్నెట్ బ్యాంకింగ్.{0,20}పాస్‌వర్డ్|ఏటీఎం పిన్|సీవీవీ|కార్డ్ పిన్)/gisu,
        /(?:net ?banking|internet banking|banking|atm|debit card|credit card|नेट बैंकिंग|इंटरनेट बैंकिंग|एटीएम|डेबिट कार्ड|क्रेडिट कार्ड|నెట్ ?బ్యాంకింగ్|ఇంటర్నెట్ బ్యాంకింగ్|ఏటీఎం|డెబిట్ కార్డ్|క్రెడిట్ కార్డ్).{0,25}(?:password|login|cvv|pin|पासवर्ड|पिन|सीवीवी|పాస్‌వర్డ్|పిన్|సీవీవీ).{0,25}(?:share|send|tell|give|bhejo|batao|भेजें|बताएं|साझा|పంపండి|చెప్పండి|ఇవ్వండి)/gisu
      ]
    },
    // ---------- C. Payment fraud ----------
    {
      id: "payment_qr_to_receive",
      indicator: "payment_fraud",
      scamType: "fake_refund_qr",
      weight: 28,
      patterns: [
        /(?:scan|स्कैन|స్కాన్).{0,35}(?:qr|code|क्यूआर|कोड|క్యూఆర్|కోడ్).{0,60}(?:receive|get|refund|credit|cashback|money|paise|पैसे|रिफंड|प्राप्त|पाएं|రీఫండ్|డబ్బు|నగదు|పొందండి)/gisu,
        /(?:receive|get|refund|cashback|paise|पैसे|रिफंड|प्राप्त|पाएं|డబ్బు|రీఫండ్|పొందండి).{0,60}(?:scan|स्कैन|స్కాన్).{0,30}(?:qr|code|क्यूआर|कोड|క్యూఆర్|కోడ్)/gisu,
        /(?:qr|क्यूआर|క్యూఆర్).{0,20}(?:scan|स्कैन|స్కాన్).{0,50}(?:receive|get|refund|cashback|paise|पैसे|रिफंड|प्राप्त|पाएं|డబ్బు|రీఫండ్|పొందండి)/gisu,
        /(?:receive|get|refund|cashback|paise|पैसे|रिफंड|प्राप्त|पाएं|డబ్బు|రీఫండ్|పొందండి).{0,60}(?:qr|क्यूआर|क्यू आर|క్యూఆర్).{0,25}(?:scan|स्कैन|స్కాన్)/gisu
      ]
    },
    {
      id: "payment_collect_refund",
      indicator: "payment_fraud",
      scamType: "fake_refund_qr",
      weight: 30,
      group: "refund_collect_approval",
      patterns: [
        /(?:approve|accept|authorize|allow|स्वीकार|स्वीकृत|मंजूर|ఆమోదించ|అంగీకరించ).{0,50}(?:collect|payment|request|कलेक्ट|भुगतान|अनुरोध|కలెక్ట్|పేమెంట్|రిక్వెస్ట్).{0,70}(?:receive|refund|get|credit|money|paise|cashback|रिफंड|पैसे|वापस|प्राप्त|డబ్బు|రీఫండ్|నగదు|పొందండి|తిరిగి)/gisu,
        /(?:collect|payment) request.{0,40}(?:approve|accept).{0,60}(?:refund|receive|get|money|paise|credit)/gisu,
        /(?:refund|रिफंड|वापसी|రీఫండ్).{0,50}(?:collect|payment) request.{0,40}(?:approve|accept|स्वीकार|ఆమోదించ)/gisu,
        /रिफंड.{0,50}(?:कलेक्ट|भुगतान) अनुरोध.{0,30}(?:स्वीकार|मंजूर)/gisu,
        /రీఫండ్.{0,50}(?:కలెక్ట్|పేమెంట్) రిక్వెస్ట్.{0,30}(?:ఆమోదించ|అంగీకరించ)/gisu
      ]
    },
    {
      id: "payment_collect_cancel_trick",
      indicator: "payment_fraud",
      scamType: "fake_refund_qr",
      weight: 28,
      group: "refund_collect_approval",
      patterns: [
        /(?:collect|payment) request.{0,80}(?:cancel|decline|reject|reverse|stop|hold|कैंसिल|रद्द|अस्वीकार|రద్దు|నిలిపివేయ|తిరస్కరించ)/gisu,
        /(?:cancel|decline|reject|reverse|stop|कैंसिल|रद्द करें|रद्द|రద్దు చేయండి|తిరస్కరించండి).{0,40}(?:collect|payment) request/gisu,
        /(?:कलेक्ट|भुगतान) अनुरोध.{0,60}(?:रद्द|कैंसिल|अस्वीकार)/gisu,
        /(?:కలెక్ట్|పేమెంట్) రిక్వెస్ట్.{0,60}(?:రద్దు|తిరస్కరించ|నిలిపివేయ)/gisu
      ]
    },
    {
      id: "payment_refund_approve",
      indicator: "payment_fraud",
      scamType: "fake_refund_qr",
      weight: 26,
      group: "refund_collect_approval",
      patterns: [
        /(?:approve|accept|authorize|स्वीकार|स्वीकृत|मंजूर|ఆమోదించండి|అంగీకరించండి).{0,40}(?:payment|request|transaction|भुगतान|अनुरोध|लेनदेन|పేమెంట్|రిక్వెస్ట్|లావాదేవీ).{0,70}(?:refund|receive|get (?:money|your money|a refund)|credited|money back|paise wapas|रिफंड|वापस|प्राप्त|డబ్బు తిరిగి|రీఫండ్|నగదు|పొందండి)/gisu,
        /(?:refund|रिफंड|वापसी|రీఫండ్).{0,50}(?:ke liye|for|కోసం|के लिए).{0,40}(?:request|payment|collect|pin|qr|अनुरोध|भुगतान|कलेक्ट|రిక్వెస్ట్|పేమెంట్|కలెక్ట్).{0,30}(?:approve|accept|enter|scan|स्वीकार|स्वीकृत|मंजूर|डालें|स्कैन|ఆమోదించండి)/gisu,
        /(?:refund|रिफंड|वापसी|రీఫండ్).{0,40}(?:accept|approve|स्वीकार|मंजूर|ఆమోదించ).{0,30}(?:request|payment|collect|pin|qr|अनुरोध|भुगतान|कलेक्ट|రిక్వెస్ట్|పేమెంట్|కలెక్ట్)/gisu
      ]
    },
    {
      id: "payment_upfront_fee",
      indicator: "payment_fraud",
      scamType: "advance_fee_scam",
      weight: 26,
      group: "upfront_fee",
      patterns: [
        /(?:pay|send|deposit|transfer|submit|भुगतान|जमा|चुकाएं|भेजें|చెల్లించండి|జమా చేయండి|పంపండి).{0,55}(?:fee|charges|deposit|tax|gst|शुल्क|फीस|टैक्स|जीएसटी|ఫీజు|శుల్కం|పన్ను|డిపాజిట్).{0,75}(?:receive|refund|prize|lottery|loan|job|withdraw|release|claim|unlock|get|पाने|प्राप्त|निकालने|दावा|इनाम|लॉटरी|నగదు|ఇనామ్|లాటరీ|రుణం|ఉద్యోగం|పొందేందుకు|క్లెయిమ్|విత్డ్రా)/gisu,
        /(?:processing|registration|delivery|release|security|service|convenience|verification|gst|tax) (?:fee|charges|amount|deposit|charge).{0,50}(?:pay|send|transfer|deposit|clear|भुगतान|जमा|चुकाएं|చెల్లించండి|పంపండి)/gisu,
        /(?:fee|charges|शुल्क|फीस|ఫీజు|శుల్కం).{0,30}(?:pay|transfer|send|deposit|भुगतान|जमा|చెల్లించండి).{0,45}(?:receive|claim|refund|prize|loan|job|withdraw|release|पाने|निकालने|प्राप्त|పొందేందుకు|పొందండి)/gisu,
        /(?:receive|refund|prize|lottery|loan|job|withdraw|release|claim|unlock|get|पाने|प्राप्त|निकालने|दावा|इनाम|लॉटरी|रिफंड|నగదు|ఇనామ్|లాటరీ|రుణం|ఉద్యోగం|పొందేందుకు|క్లెయిమ్|విత్డ్రా|రీఫండ్|బహుమతి).{0,60}(?:fee|charges|deposit|tax|gst|शुल्क|फीस|टैक्स|जीएसटी|ఫీజు|శుల్కం|పన్ను|డిపాజిట్).{0,30}(?:pay|send|deposit|transfer|submit|भुगतान|जमा|चुकाएं|भेजें|చెల్లించండి|జమా చేయండి|పంపండి)/gisu
      ]
    },
    {
      id: "payment_unexpected_demand",
      indicator: "payment_fraud",
      scamType: "suspicious_payment_request",
      weight: 10,
      patterns: [
        /(?:pay|clear|settle|transfer|send|भुगतान|चुकाएं|చెల్లించండి).{0,25}(?:₹|rs\.?|inr)\s?[\d,]+.{0,45}(?:immediately|now|today|else|otherwise|avoid|warna|turant|abhi|तुरंत|अभी|वरना|వెంటనే|ఇప్పుడే|లేకపోతే)/gisu,
        /(?:unpaid|outstanding|pending) (?:amount|bill|dues|payment|fine).{0,45}(?:pay|clear|settle|immediately|today|avoid|block|cancel|भुगतान|चुकाएं|बकाया|చెల్లించండి|బకాయి)/gisu,
        /बकाया.{0,30}(?:भुगतान|चुकाएं|जमा)/gisu,
        /బకాయి.{0,30}(?:చెల్లించండి|చెల్లించాలి)/gisu
      ]
    },
    {
      id: "payment_link_request",
      indicator: "payment_fraud",
      scamType: "suspicious_payment_request",
      weight: 10,
      group: "payment_link",
      patterns: [
        /(?:click|open|visit|tap|क्लिक|खोलें|క్లిక్ చేయండి|తెరవండి).{0,25}(?:link|url|लिंक|లింక్).{0,55}(?:pay|payment|refund|kyc|receive|claim|update|verify|भुगतान|रिफंड|केवाईसी|पाएं|प्राप्त|अपडेट|చెల్లించండి|రీఫండ్|కేవైసీ|పొందండి|నవీకరించండి)/gisu,
        /(?:pay|payment|refund|kyc|update).{0,25}(?:link|लिंक|లింక్).{0,20}(?:below|here|send|sent|click|open|नीचे|यहाँ|भेजा|క్లిక్|ఇక్కడ|పంపారు)/gisu
      ]
    },
    // ---------- D. Impersonation ----------
    {
      id: "impersonation_bank_kyc_block",
      indicator: "impersonation",
      scamType: "impersonation",
      weight: 8,
      patterns: [
        /(?:sbi|state bank|hdfc|icici|axis bank|axis|kotak|pnb|punjab national|bank of baroda|canara bank|union bank|indian bank|idfc|yes bank|federal bank|बैंक|బ్యాంక్).{0,90}(?:account.{0,25}(?:block|suspend|freeze|deactivat)|(?:block|suspend|freeze|deactivat).{0,25}account|kyc.{0,40}(?:link|click|online|whatsapp|telegram|here|update here|verify here)|(?:share|send).{0,20}(?:otp|pin)|(?:otp|pin).{0,20}(?:share|send))/gisu,
        /(?:account.{0,25}(?:block|suspend)|kyc.{0,30}(?:link|click)).{0,60}(?:sbi|hdfc|icici|axis|kotak|pnb|बैंक|బ్యాంక్)/gisu
      ]
    },
    {
      id: "impersonation_bank_official",
      indicator: "impersonation",
      scamType: "impersonation",
      weight: 12,
      patterns: [
        /(?:this is|i am|calling from|speaking from|we are calling from).{0,30}(?:your )?(?:bank|sbi|state bank|hdfc|icici|axis|kotak|pnb|bank of baroda|canara bank|union bank|बैंक|బ్యాంక్).{0,30}(?:official|executive|manager|officer|customer (?:care|support)|team|अधिकारी|कर्मचारी|प्रबंधक|ग्राहक सेवा|సిబ్బంది|మేనేజర్|కస్టమర్ కేర్)/gisu,
        /(?:bank|sbi|state bank|hdfc|icici|axis|kotak|pnb).{0,25}(?:official|executive|manager|officer|customer (?:care|support)|team).{0,25}(?:here|speaking|this side|contacting|बोल रहा|बोल रही|మాట్లాడుతున్న)/gisu,
        /बैंक.{0,20}(?:अधिकारी|कर्मचारी|प्रबंधक|ग्राहक सेवा).{0,20}(?:बोल रहा|बोल रही|हूँ|हूं|से)/gisu,
        /బ్యాంక్.{0,20}(?:అధికారి|సిబ్బంది|మేనేజర్|కస్టమర్ కేర్).{0,20}(?:మాట్లాడుతున్న|నుండి)/gisu
      ]
    },
    {
      id: "impersonation_customer_support",
      indicator: "impersonation",
      scamType: "impersonation",
      weight: 8,
      patterns: [
        /(?:this is|i am|we are|from|calling from|speaking from|connected to|your).{0,35}(?:customer (?:care|support)|support (?:team|executive)|helpdesk|technical support).{0,45}(?:bank|upi|paytm|phonepe|google pay|gpay|bhim|account|transaction|refund|kyc|payment|ग्राहक सेवा|बैंक|खाता|रिफंड|केवाईसी|కస్టమర్ కేర్|బ్యాంక్|ఖాతా|రీఫండ్|కేవైసీ)/gisu,
        /(?:customer (?:care|support)|support (?:team|executive)|helpdesk).{0,30}(?:here|speaking|this side).{0,45}(?:bank|upi|paytm|phonepe|gpay|account|transaction|refund|kyc|payment)/gisu
      ]
    },
    {
      id: "impersonation_govt",
      indicator: "impersonation",
      scamType: "impersonation",
      weight: 16,
      patterns: [
        /(?:income tax|i-?t department|rbi|reserve bank|npci|uidai|aadhaar|trai|cyber ?(?:cell|crime)|cbi|police|court|epfo|government|govt|आयकर|सरकार|पुलिस|न्यायालय|సర్కారు|ప్రభుత్వం|పోలీస్|కోర్టు|ఆదాయపు పన్ను).{0,90}(?:notice|fine|penalty|case|arrest|warrant|legal action|freeze|block|suspend|pay|जुर्माना|गिरफ्तार|नोटिस|कानूनी कार्रवाई|जब्त|జరిమానా|అరెస్ట్|నోటీసు|చట్టపరమైన|సీజ్|జప్తు|పన్ను)/gisu
      ]
    },
    {
      id: "impersonation_electricity_dept",
      indicator: "impersonation",
      scamType: "electricity_scam",
      weight: 8,
      patterns: [
        /(?:electricity (?:board|department|office|company)|power (?:department|corporation)|discom|bijli (?:department|board|office)|विद्युत विभाग|विद्युत बोर्ड|बिजली विभाग|बिजली बोर्ड|విద్యుత్ శాఖ|విద్యుత్ బోర్డు|కరెంట్ ఆఫీస్).{0,70}(?:disconnect|due|bill|pay|update|overdue|काट|बकाया|भुगतान|बिल|निलंबन|నిలిపివే|బకాయి|బిల్లు|చెల్లించ|తగ్గించ)/gisu
      ]
    },
    {
      id: "impersonation_upi_handle",
      indicator: "impersonation",
      scamType: "impersonation",
      weight: 30,
      group: "upi_handle_lookalike",
      custom: (ctx) => ctx.upiIds.filter((id) => {
        const info = inspectUpiId(id);
        return info.lookalikeHandle || Boolean(info.brandCopycat);
      })
    },
    // ---------- E. Suspicious links ----------
    {
      id: "kyc_link_request",
      indicator: "suspicious_link",
      scamType: "fake_kyc",
      weight: 16,
      group: "kyc_link",
      custom: (ctx) => {
        const mentionsKyc = /(?:kyc|know your customer|केवाईसी|केवायसी|కేవైసీ|కెవైసీ)/i.test(ctx.text);
        if (!mentionsKyc || ctx.urls.length === 0 || !hasNonOfficialUrl(ctx.urls)) return [];
        return ctx.urls.filter((u) => !u.isOfficial).map((u) => u.raw);
      }
    },
    {
      id: "link_shortener",
      indicator: "suspicious_link",
      scamType: "suspicious_link",
      weight: 16,
      group: "link_shortener",
      custom: (ctx) => ctx.urls.filter((u) => u.isShortener).map((u) => u.raw)
    },
    {
      id: "link_ip_address",
      indicator: "suspicious_link",
      scamType: "suspicious_link",
      weight: 24,
      group: "link_ip",
      custom: (ctx) => ctx.urls.filter((u) => u.isIp).map((u) => u.raw)
    },
    {
      id: "link_lookalike_domain",
      indicator: "suspicious_link",
      scamType: "suspicious_link",
      weight: 22,
      group: "link_lookalike",
      custom: (ctx) => ctx.urls.filter((u) => Boolean(u.lookalikeBrand)).map((u) => u.raw)
    },
    {
      id: "link_suspicious_tld",
      indicator: "suspicious_link",
      scamType: "suspicious_link",
      weight: 6,
      group: "link_tld",
      custom: (ctx) => ctx.urls.filter((u) => u.suspiciousTld && !u.isOfficial).map((u) => u.raw)
    },
    {
      id: "link_obfuscated",
      indicator: "suspicious_link",
      scamType: "suspicious_link",
      weight: 26,
      group: "link_obfuscated",
      custom: (ctx) => ctx.urls.filter((u) => u.hasUserInfo || u.isPunycode).map((u) => u.raw)
    },
    {
      id: "link_redirect",
      indicator: "suspicious_link",
      scamType: "suspicious_link",
      weight: 10,
      group: "link_redirect",
      custom: (ctx) => ctx.urls.filter((u) => u.redirectParam).map((u) => u.raw)
    },
    // ---------- Reward lures ----------
    {
      id: "lure_prize_winner",
      indicator: "lure",
      scamType: "lottery_prize",
      weight: 22,
      group: "prize_lure",
      patterns: [
        /(?:you (?:have )?won|you are (?:a |the )?(?:lucky )?winner|congratulations.{0,40}(?:won|winner)|lucky winner|lucky draw|lottery|jackpot|bumper (?:prize|offer)|prize money|इनाम|लॉटरी|लकी ड्रॉ|विजेता|బహుమతి|లాటరీ|లక్కీ డ్రా|విజేత|గెలుచుకున్నారు)/gisu
      ]
    },
    {
      id: "lure_guaranteed_returns",
      indicator: "lure",
      scamType: "job_investment_scam",
      weight: 18,
      group: "investment_lure",
      patterns: [
        /(?:guaranteed returns?|assured returns?|double your money|risk[- ]free (?:investment|returns?)|daily income|work from home.{0,40}(?:earn|income|₹)|fixed returns?|निश्चित रिटर्न|गारंटीड रिटर्न|पैसा दोगुना|डबल आपका पैसा|ఖచ్చితమైన రిటర్న్|డబ్బు రెట్టింపు|గ్యారంటీ రిటర్న్)/gisu
      ]
    }
  ];
  var QR_RULE_IDS = [
    "qr_receive_claim_mismatch",
    "qr_amount_mismatch",
    "qr_missing_payee",
    "qr_autopay_mandate"
  ];
  var ALL_RULE_IDS = [
    ...TEXT_RULES.map((rule) => rule.id),
    ...QR_RULE_IDS
  ];

  // src/engine/regional.ts
  var REGIONAL_RULES = [
    {
      ruleId: "urgency_account_block",
      indicator: "urgency",
      scamType: "fake_kyc",
      points: 14,
      languages: ["ta", "kn", "ml", "bn", "mr", "hi", "te"],
      patterns: [
        /(?:உங்கள்\s+)?கணக்கு.{0,30}(?:முடக்கப்படும்|முடக்கப்பட|நிறுத்தப்படும்|மூடப்படும்|உறையவைக்கப்படும்)/giu,
        /ಖಾತೆ.{0,30}(?:ನಿರ್ಬಂಧಿಸಲಾಗುತ್ತದೆ|ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ|ನಿಲ್ಲಿಸಲಾಗುತ್ತದೆ|ಮುಚ್ಚಲಾಗುತ್ತದೆ|ಬ್ಲಾಕ್\s*(?:ಆಗುತ್ತದೆ|ಆಗಿದೆ))/giu,
        /(?:നിങ്ങളുടെ\s+)?അക്കൗണ്ട്.{0,30}(?:ബ്ലോക്ക്\s*ചെയ്യും|ബ്ലോക്ക്\s*ആകും|നിർത്തലാക്കും|അടയ്ക്കും)/giu,
        /(?:আপনার\s+)?(?:অ্যাকাউন্ট|অ্যাকাউন্টটি|খাতা).{0,30}(?:ব্লক\s*(?:হবে|করা\s*হবে|হয়ে\s*যাবে)|বন্ধ\s*(?:হবে|করা\s*হবে)|স্থগিত\s*(?:হবে|করা\s*হবে))/giu,
        /(?:तुमचे|तुमचा)\s+खाते.{0,30}(?:ब्लॉक|बंद|स्थगित|गोठव)/giu,
        /account.{0,25}(?:block\s*(?:avutundi|avuthundi|avutundhi|agutte|aagutte|aagum|avum|hobe|hoil|ho\s*jayega|ho\s*jayegi|hoga|hogi)|block\s+ho\s*(?:jayega|jayegi|jaega))/giu
      ]
    },
    {
      ruleId: "fake_kyc_request",
      indicator: "fake_kyc",
      scamType: "fake_kyc",
      points: 10,
      languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
      patterns: [
        /kyc.{0,25}(?:update|verify|complete|link|cheyyandi|cheyandi|chey|karo|kijiye|karun|madbeku|venum|cheyyuka|korte\s*hobe|karna|karo\s*please)/giu,
        /(?:update|verify|complete).{0,20}kyc.{0,20}(?:karo|kijiye|cheyyandi|cheyandi|madbeku|venum|korte\s*hobe)/giu,
        /(?:केवाईसी|केवायसी).{0,25}(?:अपडेट|अपडेट करें|सत्यापित|पूरा)\s*(?:करें|करो|किजिए|कीजिए)?/giu,
        /కేవైసీ.{0,25}(?:నవీకరించండి|అప్‌డేట్\s*చేయండి|పూర్తి\s*చేయండి)/giu,
        /கேஒய்சி.{0,25}(?:புதுப்பிக்க|சரிபார்க்க|முடிக்க)/giu,
        /ಕೆವೈಸಿ.{0,25}(?:ಅಪ್‌ಡೇಟ್|ನವೀಕರಿಸಿ|ಪರಿಶೀಲಿಸಿ)/giu
      ]
    },
    {
      ruleId: "urgency_immediate_payment",
      indicator: "urgency",
      scamType: "suspicious_payment_request",
      points: 12,
      languages: ["ta", "kn", "ml", "bn", "mr", "hi", "te"],
      patterns: [
        /உடனே.{0,25}(?:பணம்|செலுத்த|அனுப்ப|செலுத்துங்கள்)/giu,
        /(?:பணம்|செலுத்த).{0,15}உடனே/giu,
        /ತಕ್ಷಣ.{0,25}(?:ಹಣ|ಪಾವತಿ|ಪಾವತಿಸಿ|ಕಳುಹಿಸಿ|ಹಾಕಿ)/giu,
        /ഉടൻ.{0,25}(?:പണം|അടയ്ക്ക|അയയ്ക്ക|നൽകുക)/giu,
        /(?:এখনই|তাড়াতাড়ি).{0,25}(?:টাকা|পেমেন্ট|পাঠান|দিন|পরিশোধ)/giu,
        /(?:लगेच|तातडीने|त्वरित).{0,25}(?:पैसे|पेमेंट|भरा|भरा|पाठवा|जमा)/giu,
        /(?:turant|jaldi|abhi|taka|tvarita|udane|ibbage).{0,20}(?:pay|payment|paise|money|bhugtan|transfer|send|karo|cheyyandi|kattiri|madi)/giu,
        /(?:pay|payment|paise|money|transfer|send).{0,20}(?:turant|jaldi|abhi|taka|tvarita|udane)/giu
      ]
    },
    {
      ruleId: "credential_otp_request",
      indicator: "fake_kyc",
      scamType: "otp_pin_theft",
      points: 52,
      languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
      patterns: [
        /otp.{0,30}(?:share|send|tell|give|cheppandi|cheppu|pampandi|pampu|bhejo|bhej\s*do|batao|bata\s*do|karo|do|bhag|bheju|kudu|kodi|helu|heli|parayu|ayakkuka|nalkuka|pankiduka|bolun|pathan|din|shar|sanga|pathva|द्या|सांगा|पाठवा|शेअर\s*करा)/giu,
        /(?:share|send|tell|give|cheppandi|pampandi|bhejo|batao|karo|bhag|kodi|helu|parayu|ayakkuka|pankiduka|bolun|pathan|shar|sanga|pathva|भेजें|बताएं|शेअर\s*करा|सांगा).{0,30}(?:otp|one\s*time\s*password|verification\s*code)/giu,
        /otp.{0,25}(?:बताएं|बताओ|बताइए|भेजें|भेजिए|भेजो|शेयर\s*करें|शेयर\s*करो|दें|दीजिए|చెప్పండి|పంపండి|ఇవ్వండి|షేర్\s*చేయండి|சொல்லுங்கள்|அனுப்புங்கள்|பகிருங்கள்|ಹೇಳಿ|ಕಳುಹಿಸಿ|ಕೊಡಿ|ಹಂಚಿಕೊಳ್ಳಿ|പറയൂ|അയയ്ക്കൂ|നൽകൂ|പങ്കിടൂ|বলুন|পাঠান|দিন|শেয়ার\s*করুন|सांगा|पाठवा|द्या|शेअर\s*करा)/giu,
        /otp.{0,25}(?:பகிர|சொல்ல|அனுப்ப|கொடு)/giu,
        /otp.{0,25}(?:ಹಂಚಿಕೊ|ಹೇಳಿ|ಕಳುಹಿಸ|ಕೊಡಿ)/giu,
        /otp.{0,25}(?:പങ്കിട|പറയൂ|അയയ്ക്ക|നൽകൂ)/giu,
        /otp.{0,25}(?:শেয়ার|বলুন|পাঠান|দিন)/giu,
        /otp.{0,25}(?:शेअर|सांगा|पाठवा|द्या)/giu
      ]
    },
    {
      ruleId: "credential_upi_pin_share",
      indicator: "fake_kyc",
      scamType: "otp_pin_theft",
      points: 52,
      languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
      patterns: [
        /(?:upi[\s-]?pin|m-?pin|पिन|పిన్).{0,25}(?:share|send|tell|give|bhejo|batao|cheppandi|pampandi|karo|do|bhag|kodi|helu|parayu|ayakkuka|pankiduka|bolun|pathan|shar|sanga|pathva|पाठवा|सांगा|शेअर)/giu,
        /(?:share|send|tell|give|bhejo|batao|cheppandi|pampandi|karo|kodi|helu|parayu|ayakkuka|pankiduka|pathva|भेजें|बताएं|शेअर\s*करा).{0,25}(?:upi[\s-]?pin|m-?pin|पिन|పిన్)/giu,
        /(?:upi[\s-]?pin|m-?pin|pin|पिन|పిన్).{0,25}(?:பகிர|சொல்ல|அனுப்ப|ಹಂಚಿಕೊ|ಹೇಳಿ|പങ്കിട|പറയൂ|শেয়ার|বলুন|शेअर|सांगा)/giu
      ]
    },
    {
      ruleId: "payment_qr_to_receive",
      indicator: "payment_fraud",
      scamType: "fake_refund_qr",
      points: 28,
      languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
      patterns: [
        /(?:qr|क्यूआर|క్యూఆర్|क्यू\s*आर).{0,35}(?:scan|स्कैन|స్కాన్|ஸ்கேன்|ಸ್ಕ್ಯಾನ್|സ്കാൻ|স্ক্যান|स्कॅन).{0,55}(?:receive|get|refund|cashback|paise|money|पैसे|रिफंड|प्राप्त|पाएं|డబ్బు|రీఫండ్|నగదు|பணம்|ரீஃபண்ட்|திருப்பி|ಹಣ|ರಿಫಂಡ್|ಮರಳಿ|പണം|റീഫണ്ട്|തിരികെ|টাকা|রিফান্ড|ফেরত|परत)/giu,
        /(?:receive|get|refund|cashback|paise|money|पैसे|रिफंड|प्राप्त|పాణం|డబ్బు|రీఫండ్|పొందండి|பணம்|ரீஃபண்ட்|திருப்பி|ಹಣ|ರಿಫಂಡ್|ಮರಳಿ|പണം|റീഫണ്ട്|തിരികെ|টাকা|রিফান্ড|ফেরত|पैसे|रिफंड|परत).{0,55}(?:qr|क्यूआर|క్యూఆర్|क्यू\s*आर).{0,25}(?:scan|स्कैन|స్కాన్|ஸ்கேன்|ಸ್ಕ್ಯಾನ್|സ്കാൻ|স্ক্যান|स्कॅन)/giu,
        /(?:refund|cashback|paise|money|dabbulu|panam|paisa|taka|refund\s*amount).{0,35}(?:qr|scan\s*qr|qr\s*scan|scan\s*this)/giu
      ]
    },
    {
      ruleId: "payment_upfront_fee",
      indicator: "payment_fraud",
      scamType: "advance_fee_scam",
      points: 26,
      languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
      patterns: [
        /(?:pay|send|deposit|transfer|bharo|cheyyandi|kattiri|kodu|nalkuka|pathao|pathva|bhara|भरा|चुकवा|भेजें|చెల్లించండి|పంపండి).{0,45}(?:fee|charges|शुल्क|फीस|ఫీజు|கட்டணம்|ಶುಲ್ಕ|ഫീസ്|ফি|শুল্ক|फी).{0,55}(?:receive|refund|prize|lottery|loan|job|claim|get|subsidy|benefit|पाने|प्राप्त|इनाम|लॉटरी|రుణం|ఉద్యోగం|బహుమతి|సబ్సిడీ|பரிசு|வேலை|கடன்|ಸಬ್ಸಿಡಿ|ಬಹುಮಾನ|ಉದ್ಯೋಗ|സബ്സിഡി|സമ്മാനം|ജോലി|ভর্তুকি|পুরস্কার|চাকরি|अनुदान|बक्षीस|नोकरी)/giu,
        /(?:processing|registration|verification|joining|release)\s*(?:fee|charges|amount).{0,40}(?:pay|send|transfer|bharo|cheyyandi|kattiri|karo|kijiye|karna)/giu,
        /(?:pay|send).{0,25}(?:₹|rs\.?|inr)\s*[\d,]+.{0,45}(?:receive|get|refund|prize|subsidy|benefit|loan|job|claim)/giu,
        /(?:pay|send).{0,25}(?:₹|rs\.?|inr)\s*[\d,]+.{0,45}(?:पाने|प्राप्त|रिफंड|इनाम|సబ్సిడీ|పొందడానికి|రీఫండ్|பெற|பரிசு|ಪಡೆಯಲು|ಬಹುಮಾನ|ലഭിക്കാൻ|സമ്മാനം|পেতে|পুরস্কার|मिळवण्यासाठी|बक्षीस)/giu
      ]
    },
    {
      ruleId: "lure_prize_winner",
      indicator: "lure",
      scamType: "lottery_prize",
      points: 22,
      languages: ["ta", "kn", "ml", "bn", "mr"],
      patterns: [
        /(?:பரிசு|லாட்டரி|வெற்றி|வென்றுள்ளீர்கள்|அதிர்ஷ்டசாலி)/giu,
        /(?:ಬಹುಮಾನ|ಲಾಟರಿ|ಗೆದ್ದಿದ್ದೀರಿ|ಅದೃಷ್ಟವಂತ)/giu,
        /(?:സമ്മാനം|ലോട്ടറി|നേടി|ഭാഗ്യവാൻ)/giu,
        /(?:পুরস্কার|লটারি|জিতেছেন|ভাগ্যবান)/giu,
        /(?:बक्षीस|लॉटरी|जिंकले|भाग्यवान)/giu
      ]
    },
    {
      ruleId: "impersonation_bank_official",
      indicator: "impersonation",
      scamType: "impersonation",
      points: 12,
      languages: ["ta", "kn", "ml", "bn", "mr", "hi", "te"],
      patterns: [
        /(?:நான்|இதுவா|இங்கே).{0,25}(?:வங்கி|எஸ்பிஐ|எச்டிஎஃப்சி|ஐசிஐசிஐ|வாடிக்கையாளர் சேவை).{0,20}(?:அதிகாரி|பிரதிநிதி|குழு|மேலாளர்)/giu,
        /ನಾನು.{0,25}(?:ಬ್ಯಾಂಕ್|ಎಸ್‌ಬಿಐ|ಎಚ್‌ಡಿಎಫ್‌ಸಿ|ಗ್ರಾಹಕ ಸೇವೆ).{0,20}(?:ಅಧಿಕಾರಿ|ಪ್ರತಿನಿಧಿ|ತಂಡ|ಮ್ಯಾನೇಜರ್)/giu,
        /ഞാൻ.{0,25}(?:ബാങ്ക്|എസ്ബിഐ|എച്ച്ഡിഎഫ്സി|കസ്റ്റമർ കെയർ).{0,20}(?:ഓഫീസർ|പ്രതിനിധി|ടീം|മാനേജർ)/giu,
        /আমি.{0,25}(?:ব্যাংক|এসবিআই|এইচডিএফসি|গ্রাহক সেবা).{0,20}(?:কর্মকর্তা|প্রতিনিধি|দল|ম্যানেজার)/giu,
        /मी.{0,25}(?:बँक|एसबीआय|एचडीएफसी|ग्राहक सेवा).{0,20}(?:अधिकारी|प्रतिनिधी|टीम|व्यवस्थापक)/giu,
        /(?:sbi|bank|एसबीआई|बैंक|బ్యాంక్).{0,25}(?:customer\s*(?:care|support)).{0,25}(?:से|नుండి|నుండి|saying|speaking|calling)/giu,
        /(?:నేను|ఇక్కడి\s*నుండి).{0,25}(?:బ్యాంక్|ఎస్బీఐ|కస్టమర్\s*కేర్).{0,20}(?:అధికారి|ప్రతినిధి|టీమ్|మేనేజర్)/giu
      ]
    }
  ];
  var SCRIPT_PATTERNS = [
    { script: "Devanagari", re: /[\u0900-\u097F]/ },
    { script: "Telugu", re: /[\u0C00-\u0C7F]/ },
    { script: "Tamil", re: /[\u0B80-\u0BFF]/ },
    { script: "Kannada", re: /[\u0C80-\u0CFF]/ },
    { script: "Malayalam", re: /[\u0D00-\u0D7F]/ },
    { script: "Bengali", re: /[\u0980-\u09FF]/ },
    { script: "Gujarati", re: /[\u0A80-\u0AFF]/ },
    { script: "Gurmukhi", re: /[\u0A00-\u0A7F]/ },
    { script: "Odia", re: /[\u0B00-\u0B7F]/ },
    { script: "Arabic", re: /[\u0600-\u06FF]/ }
  ];
  var SCRIPT_LANGUAGE = {
    Devanagari: { code: "hi", name: "Hindi" },
    Telugu: { code: "te", name: "Telugu" },
    Tamil: { code: "ta", name: "Tamil" },
    Kannada: { code: "kn", name: "Kannada" },
    Malayalam: { code: "ml", name: "Malayalam" },
    Bengali: { code: "bn", name: "Bengali" },
    Gujarati: { code: "gu", name: "Gujarati" },
    Gurmukhi: { code: "pa", name: "Punjabi" },
    Odia: { code: "or", name: "Odia" },
    Arabic: { code: "ur", name: "Urdu" }
  };
  var ROMANIZED_HINTS = [
    {
      code: "te",
      name: "Telugu",
      re: /\b(?:avutundi|avuthundi|avutundhi|cheyyandi|cheyandi|cheppandi|pampandi|pampandi|kavali|vaddu|ledu|dabbulu|undi|unnaru|cheyyalani|kattiri)\b/iu
    },
    {
      code: "hi",
      name: "Hindi",
      re: /\b(?:ho jayega|ho jayegi|hai ji|karo|kijiye|karna|bhejo|bhej do|batao|bata do|paise|turant|abhi|warna|nahi to|kar do|karwana)\b/iu
    },
    {
      code: "mr",
      name: "Marathi",
      re: /\b(?:kare|kara|karun|mhanje|nahi tar|paise pathva|pathva|sanga|bharva|bhara|lagnaar aahe|honaar)\b/iu
    },
    {
      code: "ta",
      name: "Tamil",
      re: /\b(?:venum|venam|pannunga|panunga|aagum|aakum|anuppunga|seluthunga|kaasu|panam|sollunga|pannu)\b/iu
    },
    {
      code: "kn",
      name: "Kannada",
      re: /\b(?:madbeku|maadbeku|aagutte|aaguthe|kodri|kodi|helri|heli|kalsi|haaku|hana|tumba)\b/iu
    },
    {
      code: "ml",
      name: "Malayalam",
      re: /\b(?:venam|venda|cheyyuka|cheyyanam|aavum|aakum|ayakkuka|nalkuka|panam|parayu|cheyyu)\b/iu
    },
    {
      code: "bn",
      name: "Bengali",
      re: /\b(?:hobe|korte hobe|kore din|pathan|din|taka|bolun|korun|dorkar|korbe)\b/iu
    }
  ];
  function detectLanguages(text) {
    const hitMap = /* @__PURE__ */ new Map();
    const addHit = (hit) => {
      if (!hitMap.has(hit.code)) hitMap.set(hit.code, hit);
    };
    for (const { script, re } of SCRIPT_PATTERNS) {
      if (!re.test(text)) continue;
      if (script === "Devanagari") {
        const marathi = /(?:आहे|आहेत|तुम्ही|तुमचे|तुमचा|तुमच्या|करा|करू|पाठवा|लागेल|होईल|आजच|रात्री|लगेच)/u.test(text);
        const hindi = /(?:है|हैं|आपका|आपके|आपकी|करें|कीजिए|भेजें|बताएं|होगा|होगी|लगेगा|तुरंत)/u.test(text);
        if (marathi && !hindi) addHit({ code: "mr", name: "Marathi", script: "Devanagari", tier: "script" });
        else if (hindi && marathi) {
          addHit({ code: "hi", name: "Hindi", script: "Devanagari", tier: "mixed" });
          addHit({ code: "mr", name: "Marathi", script: "Devanagari", tier: "mixed" });
        } else if (marathi) addHit({ code: "mr", name: "Marathi", script: "Devanagari", tier: "script" });
        else addHit({ code: "hi", name: "Hindi", script: "Devanagari", tier: "script" });
        continue;
      }
      const lang = SCRIPT_LANGUAGE[script];
      if (lang) addHit({ code: lang.code, name: lang.name, script, tier: "script" });
    }
    const hasLatin = /[A-Za-z]{3,}/.test(text);
    let romanized = false;
    if (hasLatin) {
      for (const hint of ROMANIZED_HINTS) {
        if (hint.re.test(text)) {
          romanized = true;
          addHit({ code: hint.code, name: hint.name, script: "Latin", tier: "romanized" });
        }
      }
      if (!romanized && /[A-Za-z]{3,}/.test(text)) {
        addHit({ code: "en", name: "English", script: "Latin", tier: "script" });
      } else if (romanized) {
        addHit({ code: "en", name: "English", script: "Latin", tier: "mixed" });
      }
    }
    const detected = Array.from(hitMap.values());
    const hasIndic = detected.some((hit) => hit.script !== "Latin");
    return {
      detected,
      mixed: hasLatin && (hasIndic || romanized),
      transliterated: romanized
    };
  }
  function collectMatches(pattern, text) {
    const matches = [];
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match[0].length === 0) {
        pattern.lastIndex += 1;
        continue;
      }
      if (isNegatedMatch(text, match.index, match[0])) continue;
      const cleaned = match[0].trim().replace(/\s+/g, " ").slice(0, 220);
      if (cleaned && !matches.includes(cleaned) && matches.length < 4) matches.push(cleaned);
      if (match[0].length > 400) pattern.lastIndex = match.index + 1;
    }
    return matches;
  }
  function analyzeRegionalText(originalText, existing) {
    const text = originalText.normalize("NFC").toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/नहीं\s*तो/gu, (m) => " ".repeat(m.length));
    const findings = [...existing];
    const usedRuleIds = new Set(existing.map((finding) => finding.ruleId));
    const phrases = [];
    for (const rule of REGIONAL_RULES) {
      if (usedRuleIds.has(rule.ruleId)) continue;
      const matches = [];
      for (const pattern of rule.patterns) {
        for (const match of collectMatches(pattern, text)) {
          if (!matches.includes(match) && matches.length < 4) matches.push(match);
        }
      }
      if (matches.length === 0) continue;
      findings.push({
        ruleId: rule.ruleId,
        indicator: rule.indicator,
        scamType: rule.scamType,
        points: rule.points,
        matches
      });
      usedRuleIds.add(rule.ruleId);
      for (const match of matches) {
        phrases.push({ phrase: match, language: rule.languages[0], ruleId: rule.ruleId });
      }
    }
    const detection = detectLanguages(originalText);
    const hasRegionalHits = phrases.length > 0;
    const summaryKey = phrases.length === 0 ? "language.summary.clean" : detection.mixed || detection.transliterated ? "language.summary.mixed" : "language.summary.regional";
    return {
      findings,
      languageAnalysis: {
        detected: detection.detected,
        mixed: detection.mixed,
        transliterated: detection.transliterated,
        phrases: phrases.slice(0, 12),
        indicatorCount: hasRegionalHits ? phrases.length : 0,
        summaryKey,
        originalPreserved: true
      }
    };
  }

  // src/engine/engine.ts
  var EngineInputError = class extends Error {
    code;
    constructor(code, message) {
      super(message);
      this.name = "EngineInputError";
      this.code = code;
    }
  };
  function normalizeText(text) {
    return text.normalize("NFC").toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[।॥]/g, ".");
  }
  var RULE_GROUPS = /* @__PURE__ */ new Map();
  for (const rule of TEXT_RULES) RULE_GROUPS.set(rule.id, rule.group);
  RULE_GROUPS.set("payment_pin_for_receiving", "upi_pin_request");
  var KYC_THREAT_RULE = TEXT_RULES.find((r) => r.id === "fake_kyc_suspension_threat");
  var RULE_EVAL_ORDER = [
    ...KYC_THREAT_RULE ? [KYC_THREAT_RULE] : [],
    ...TEXT_RULES.filter((r) => r.id !== "fake_kyc_suspension_threat")
  ];
  function matchRule(rule, ctx) {
    const matches = [];
    const push = (raw) => {
      const cleaned = raw.trim().replace(/\s+/g, " ").slice(0, 220);
      if (cleaned && !matches.includes(cleaned) && matches.length < 4) matches.push(cleaned);
    };
    if (rule.custom) {
      for (const value of rule.custom(ctx)) push(value);
      return matches;
    }
    if (!rule.patterns) return matches;
    for (const pattern of rule.patterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(ctx.text)) !== null) {
        if (match[0].length === 0) {
          pattern.lastIndex += 1;
          continue;
        }
        if (rule.checkNegation && isNegatedMatch(ctx.text, match.index, match[0])) continue;
        push(match[0]);
      }
    }
    return matches;
  }
  function collectTextFindings(text, existing = []) {
    const findings = [...existing];
    const usedGroups = /* @__PURE__ */ new Set();
    const usedRuleIds = /* @__PURE__ */ new Set();
    for (const finding of existing) {
      usedRuleIds.add(finding.ruleId);
      const group = RULE_GROUPS.get(finding.ruleId);
      if (group) usedGroups.add(group);
    }
    const ctx = {
      text: normalizeText(text),
      original: text,
      urls: extractUrls(text),
      upiIds: extractUpiIds(text)
    };
    for (const rule of RULE_EVAL_ORDER) {
      if (usedRuleIds.has(rule.id)) continue;
      if (rule.group && usedGroups.has(rule.group)) continue;
      const matches = matchRule(rule, ctx);
      if (matches.length === 0) continue;
      findings.push({
        ruleId: rule.id,
        indicator: rule.indicator,
        scamType: rule.scamType,
        points: rule.weight,
        matches
      });
      usedRuleIds.add(rule.id);
      if (rule.group) usedGroups.add(rule.group);
    }
    return findings;
  }
  var CREDENTIAL_RULES = /* @__PURE__ */ new Set([
    "credential_otp_request",
    "credential_upi_pin_share",
    "credential_upi_pin_enter",
    "credential_bank_details_request"
  ]);
  var RECEIVE_TRAP_RULES = /* @__PURE__ */ new Set([
    "payment_qr_to_receive",
    "payment_collect_refund",
    "payment_collect_cancel_trick",
    "payment_refund_approve"
  ]);
  function computeCombos(findings) {
    const ids = new Set(findings.map((f) => f.ruleId));
    const hasAny = (...wanted) => wanted.some((id) => ids.has(id));
    const combos = [];
    const add = (comboId, points, condition) => {
      if (condition) combos.push({ comboId, points });
    };
    const hasFakeKyc = findings.some(
      (f) => f.indicator === "fake_kyc" || f.scamType === "fake_kyc"
    );
    const hasUrgency = findings.some((f) => f.indicator === "urgency");
    const hasLink = findings.some((f) => f.indicator === "suspicious_link");
    const hasCredential = findings.some((f) => CREDENTIAL_RULES.has(f.ruleId));
    const hasReceiveTrap = findings.some((f) => RECEIVE_TRAP_RULES.has(f.ruleId));
    const hasOtherThanCredential = findings.some((f) => !CREDENTIAL_RULES.has(f.ruleId));
    const hasImpersonation = findings.some((f) => f.indicator === "impersonation");
    add("combo_kyc_urgency_link", 10, hasFakeKyc && hasUrgency && hasLink);
    add(
      "combo_credential_with_context",
      14,
      hasCredential && hasOtherThanCredential && !(hasReceiveTrap && hasCredential)
    );
    add("combo_receive_money_trap", 14, hasReceiveTrap && hasCredential);
    add("combo_pin_for_receiving", 21, ids.has("payment_pin_for_receiving"));
    const utilityPressure = hasAny(
      "urgency_immediate_payment",
      "payment_unexpected_demand",
      "payment_upfront_fee",
      "payment_link_request",
      "payment_collect_refund"
    );
    add(
      "combo_utility_payment_pressure",
      16,
      ids.has("urgency_electricity_disconnect") && utilityPressure && (hasLink || hasImpersonation)
    );
    add(
      "combo_prize_fee",
      16,
      ids.has("lure_prize_winner") && ids.has("payment_upfront_fee")
    );
    add(
      "combo_authority_pressure",
      10,
      hasImpersonation && (hasUrgency || findings.some((f) => f.indicator === "payment_fraud") || hasAny(...CREDENTIAL_RULES))
    );
    return combos;
  }
  var SCAM_PRIORITY = [
    "electricity_scam",
    "fake_refund_qr",
    "fake_kyc",
    "otp_pin_theft",
    "advance_fee_scam",
    "lottery_prize",
    "job_investment_scam",
    "impersonation",
    "suspicious_link",
    "suspicious_payment_request",
    "limited_offer",
    "normal_or_unclear"
  ];
  var INDICATOR_PRIORITY = [
    "fake_kyc",
    "payment_fraud",
    "impersonation",
    "urgency",
    "suspicious_link",
    "lure",
    "none"
  ];
  function pickPrimary(findings) {
    if (findings.length === 0) {
      return { scamType: "normal_or_unclear", indicator: "none" };
    }
    const typeTotals = /* @__PURE__ */ new Map();
    for (const f of findings) {
      const entry = typeTotals.get(f.scamType) ?? { total: 0, max: 0 };
      entry.total += f.points;
      entry.max = Math.max(entry.max, f.points);
      typeTotals.set(f.scamType, entry);
    }
    const sortedTypes = Array.from(typeTotals.entries()).sort((a, b) => {
      if (b[1].total !== a[1].total) return b[1].total - a[1].total;
      if (b[1].max !== a[1].max) return b[1].max - a[1].max;
      return SCAM_PRIORITY.indexOf(a[0]) - SCAM_PRIORITY.indexOf(b[0]);
    });
    let scamType = sortedTypes[0]?.[0] ?? "normal_or_unclear";
    const ruleIds = new Set(findings.map((f) => f.ruleId));
    if (ruleIds.has("lure_prize_winner")) scamType = "lottery_prize";
    else if (ruleIds.has("urgency_electricity_disconnect")) scamType = "electricity_scam";
    const indicatorTotals = /* @__PURE__ */ new Map();
    for (const f of findings) {
      indicatorTotals.set(f.indicator, (indicatorTotals.get(f.indicator) ?? 0) + f.points);
    }
    const sortedIndicators = Array.from(indicatorTotals.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return INDICATOR_PRIORITY.indexOf(a[0]) - INDICATOR_PRIORITY.indexOf(b[0]);
    });
    return { scamType, indicator: sortedIndicators[0]?.[0] ?? "none" };
  }
  function buildRecommendations(findings, level, score, thresholds) {
    const ids = new Set(findings.map((f) => f.ruleId));
    const indicators = new Set(findings.map((f) => f.indicator));
    const types = new Set(findings.map((f) => f.scamType));
    const recommendations = [];
    const add = (key) => {
      if (!recommendations.includes(key)) recommendations.push(key);
    };
    const sharedSecret = [
      "credential_otp_request",
      "credential_upi_pin_share",
      "credential_upi_pin_enter",
      "credential_bank_details_request",
      "payment_pin_for_receiving"
    ].some((id) => ids.has(id));
    const receiveTrap = findings.some((f) => RECEIVE_TRAP_RULES.has(f.ruleId)) || ids.has("payment_pin_for_receiving") || ids.has("qr_receive_claim_mismatch") || ids.has("qr_autopay_mandate");
    if (receiveTrap) add("rec.no_qr_or_collect");
    if (indicators.has("suspicious_link")) add("rec.dont_click_link");
    add("rec.never_share");
    if (sharedSecret) add("rec.credential_if_shared");
    if (ids.has("payment_upfront_fee") || ids.has("lure_prize_winner")) {
      add("rec.no_fee_for_reward");
    }
    if (types.has("fake_kyc") || types.has("electricity_scam") || indicators.has("fake_kyc")) {
      add("rec.verify_official");
    }
    if (indicators.has("impersonation") || ids.has("impersonation_electricity_dept")) {
      add("rec.use_official_number");
    }
    if (score > thresholds.lowMax || indicators.has("payment_fraud") || ids.has("qr_amount_mismatch")) {
      add("rec.pause_payment");
    }
    if (level === "high" || level === "suspicious" || sharedSecret) {
      add("rec.emergency_1930");
    }
    if (level === "low") add("rec.low_risk");
    return recommendations;
  }
  function inactiveModelAssessment() {
    return { status: "not_active", contribution: 0 };
  }
  function buildUnverified(level, extra = []) {
    const unverified = [{ code: "RULE_BASED_LIMIT" }];
    if (level === "low") unverified.push({ code: "LOW_SCORE_NOT_SAFE" });
    for (const note of extra) {
      if (!unverified.some((n) => n.code === note.code)) unverified.push(note);
    }
    return unverified;
  }
  function buildExplanation(rulePoints, comboPoints, modelPoints, thresholds) {
    const rawScore = rulePoints + comboPoints + modelPoints;
    const score = Math.max(0, Math.min(100, Math.round(rawScore)));
    return {
      score,
      explanation: {
        rulePoints: Math.round(rulePoints),
        comboPoints: Math.round(comboPoints),
        modelPoints: Math.round(modelPoints),
        rawScore: Math.round(rawScore),
        finalScore: score,
        capped: rawScore > 100,
        thresholds
      }
    };
  }
  function buildResult(input, options) {
    const thresholds = resolveThresholds(options?.thresholds);
    const rulePoints = input.findings.reduce((sum, f) => sum + f.points, 0);
    const comboPoints = input.combos.reduce((sum, c) => sum + c.points, 0);
    const model = input.model ?? inactiveModelAssessment();
    const { explanation, score } = buildExplanation(
      rulePoints,
      comboPoints,
      model.contribution,
      thresholds
    );
    const level = classifyScore(score, thresholds);
    const primary = pickPrimary(input.findings);
    const recommendationKeys = buildRecommendations(input.findings, level, score, thresholds);
    const unverified = buildUnverified(level, input.extraUnverified);
    const idPart = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    return {
      id: `rakshak-${idPart}`,
      inputType: input.inputType,
      analysedAt: (/* @__PURE__ */ new Date()).toISOString(),
      score,
      rawScore: Math.round(explanation.rawScore),
      level,
      primaryCategory: primary.indicator,
      primaryScamType: primary.scamType,
      findings: input.findings,
      combos: input.combos,
      recommendationKeys,
      unverified,
      qr: input.qr,
      thresholds,
      inputText: (input.inputText ?? "").trim().slice(0, 5e3),
      explanation,
      model,
      ruleCount: TEXT_RULES.length,
      version: ENGINE_VERSION,
      ...input.languageAnalysis ? { languageAnalysis: input.languageAnalysis } : {}
    };
  }
  function analyzeMessage(text, options = {}) {
    if (typeof text !== "string" || text.trim().length === 0) {
      throw new EngineInputError("EMPTY_MESSAGE", "Enter a message to check.");
    }
    const baseFindings = collectTextFindings(text);
    const regional = analyzeRegionalText(text, baseFindings);
    const findings = regional.findings;
    const combos = computeCombos(findings);
    const extraUnverified = [];
    if (options.ocr) extraUnverified.push({ code: "UNVERIFIED_OCR_TEXT" });
    const upiIds = extractUpiIds(text);
    if (upiIds.length > 0) {
      extraUnverified.push({
        code: "UNVERIFIED_MESSAGE_UPI_IDS",
        params: { count: upiIds.length }
      });
    }
    const flagged = upiIds.map((id) => inspectUpiId(id)).find((info) => hasUpiHandleWarning(info));
    if (flagged) {
      extraUnverified.push({
        code: "UNVERIFIED_UPI_LOOKALIKE",
        params: {
          id: flagged.normalized,
          handle: flagged.handle,
          closest: flagged.closestHandle ?? flagged.brandCopycat ?? flagged.handle
        }
      });
    }
    return buildResult(
      {
        inputType: options.inputType ?? "message",
        findings,
        combos,
        extraUnverified,
        inputText: text,
        languageAnalysis: regional.languageAnalysis
      },
      options
    );
  }

  // src/i18n/dictionaries/en.ts
  var en = {
    // App, navigation and common actions
    "app.name": "UPI Rakshak",
    "app.tagline": "Think Before You Pay. Stay Safe with UPI Rakshak.",
    "app.subtitle": "Your multilingual digital payment safety companion.",
    "nav.home": "Home",
    "nav.checker": "Scam Checker",
    "nav.qr": "QR Check",
    "nav.reports": "Reports",
    "nav.dashboard": "Dashboard",
    "nav.review": "Review",
    "nav.menu": "Open menu",
    "nav.closeMenu": "Close menu",
    "nav.language": "Language",
    "nav.skip": "Skip to main content",
    "nav.cta": "Check a message",
    "nav.tagline": "Think before you pay",
    "nav.primary": "Primary navigation",
    "nav.mobile": "Mobile navigation",
    "partial.banner": "This language is partially translated. Untranslated text is shown in English.",
    "common.analyse": "Analyse",
    "common.analysing": "Analysing...",
    "common.clear": "Clear",
    "common.copyReport": "Copy analysis report",
    "common.copied": "Report copied",
    "common.copyFailed": "Could not copy automatically. Select the report text and copy it.",
    "common.checkAnother": "Check something else",
    "common.backHome": "Back to home",
    "common.optional": "Optional",
    "common.loading": "Loading...",
    "common.tryAgain": "Try again",
    "common.refresh": "Refresh",
    "common.unverified": "Unverified",
    "footer.disclaimer": "UPI Rakshak is an independent public-awareness tool. It is not affiliated with NPCI, RBI or any bank. Rule-based checks can miss new scam wording. A low score does not guarantee safety.",
    "footer.privacy": "We never ask for your OTP, UPI PIN or bank password.",
    "footer.emergency": "Cyber financial fraud helpline: 1930",
    // Homepage
    "home.eyebrow": "Digital payment safety for everyone",
    "home.lead": "Check a suspicious message, QR code or UPI request before you pay. No sign-up. Free to use.",
    "home.action.message.title": "Check Suspicious Message",
    "home.action.message.desc": "Paste an SMS or WhatsApp message and see the warning signs.",
    "home.action.message.cta": "Check a message",
    "home.action.qr.title": "Analyse QR Code",
    "home.action.qr.desc": "Upload a QR image to see what it will do before you pay.",
    "home.action.qr.cta": "Check a QR code",
    "home.action.upi.title": "Check UPI Payment Details",
    "home.action.upi.desc": "Review a UPI ID, amount and payment note before you pay.",
    "home.action.upi.cta": "Check payment details",
    "home.action.reports.title": "Community Scam Reports",
    "home.action.reports.desc": "Report suspicious IDs or numbers and see what others have reported.",
    "home.action.reports.cta": "View and report",
    "home.emergencyTitle": "Remember",
    "home.emergencyReminder": "Never scan a QR code or approve a UPI collect request to receive money.",
    "home.secrets.title": "Genuine requests never need these",
    "home.secrets.desc": "Bank staff, UPI apps and government offices do not ask you to share these to receive money or verify KYC.",
    "home.secrets.otp": "OTP",
    "home.secrets.otpDesc": "One-time password sent to your phone",
    "home.secrets.pin": "UPI PIN",
    "home.secrets.pinDesc": "The PIN you use only inside your UPI app",
    "home.secrets.password": "Bank password",
    "home.secrets.passwordDesc": "Net banking password, CVV or ATM PIN",
    "home.helpline.title": "Lost money or shared a secret?",
    "home.helpline.desc": "Call the national cybercrime helpline 1930 and report at cybercrime.gov.in without delay. Also inform your bank.",
    "home.steps.title": "How it works",
    "home.steps.subtitle": "A simple check before you pay.",
    "home.step1.label": "STEP 1",
    "home.step1.title": "Submit",
    "home.step1.desc": "Paste a suspicious message, upload a QR code or enter payment details.",
    "home.step2.label": "STEP 2",
    "home.step2.title": "Analyse",
    "home.step2.desc": "Our fraud detection engine checks suspicious patterns and payment indicators.",
    "home.step3.label": "STEP 3",
    "home.step3.title": "Protect",
    "home.step3.desc": "Understand the risk and receive a clear recommendation.",
    "home.trust.device": "Text checks run on your device",
    "home.trust.free": "Free. No sign-up.",
    "home.trust.lang": "Built for 22 Indian languages",
    "home.limit.title": "What this check can and cannot do",
    "home.limit.1": "It finds known scam patterns and explains each red flag.",
    "home.limit.2": "It cannot verify who owns a UPI ID, phone number or bank account.",
    "home.limit.3": "A low score means we found few warning signs. It does not prove that a message is safe.",
    // Scam checker
    "checker.title": "Scam Checker",
    "checker.subtitle": "Choose what you want to check. Text checks run in your browser and need no internet.",
    "checker.tab.message": "Message",
    "checker.tab.upi": "UPI details",
    "checker.tab.image": "Image",
    "checker.privacy": "Nothing you type here is sent to a server or stored.",
    "checker.disclaimer": "We never ask for your OTP, UPI PIN or bank password. Do not paste them into this form.",
    "checker.message.label": "Paste the message",
    "checker.message.placeholder": "Paste the full SMS or WhatsApp message here. Include any link.",
    "checker.message.hint": "Do not paste a real OTP, UPI PIN or password.",
    "checker.message.samples": "Try a sample message",
    "checker.message.sample.kyc": "Fake KYC",
    "checker.message.sample.electricity": "Electricity bill",
    "checker.message.sample.refund": "Refund QR",
    "checker.message.sample.lottery": "Lottery win",
    "checker.message.sample.kyc.text": "Dear Customer, Your SBI account will be blocked today. Complete KYC immediately to avoid suspension. Click here to update: http://sbi-kyc-update.xyz/verify",
    "checker.message.sample.electricity.text": "URGENT: Your electricity will be disconnected tonight. Last warning! Pay \u20B91,250 immediately at http://pay-electric-bill.top or call 9876543210.",
    "checker.message.sample.refund.text": "Your refund of \u20B94,999 is ready. Scan this QR code and enter your UPI PIN to receive the money.",
    "checker.message.sample.lottery.text": "Congratulations! You have won \u20B925,00,000 in the KBC Lucky Draw. Pay \u20B95,000 processing fee to claim your prize today.",
    "checker.message.error.empty": "Enter a message to check.",
    "checker.message.error.short": "Add at least 10 characters so the check can find patterns.",
    "checker.message.offline": "Text analysis runs fully on your device. It works without internet.",
    "checker.message.charCount": "{count} characters",
    "checker.upi.label": "UPI details",
    "checker.upi.upiId.label": "UPI ID",
    "checker.upi.upiId.placeholder": "name@bank",
    "checker.upi.upiId.hint": "For example: name@okhdfcbank",
    "checker.upi.amount.label": "Payment amount (\u20B9)",
    "checker.upi.amount.placeholder": "500",
    "checker.upi.note.label": "Payment note",
    "checker.upi.note.placeholder": "For example: KYC update fee, refund, tuition fee",
    "checker.upi.note.hint": "Paste the reason or note the requester sent you, if any.",
    "checker.upi.error.upiId": "Enter a valid UPI ID, like name@bank.",
    "checker.upi.error.amount": "Enter an amount greater than \u20B90.",
    "checker.upi.hint": "We check the ID format, the handle and the note. We cannot confirm who owns the UPI ID.",
    "checker.image.label": "Image check",
    "checker.image.dropTitle": "Upload a payment screenshot or QR image",
    "checker.image.dropHint": "PNG, JPG or WebP, up to 5 MB. The image is read on your device.",
    "checker.image.choose": "Choose image",
    "checker.image.change": "Change image",
    "checker.image.remove": "Remove image",
    "checker.image.previewAlt": "Preview of the uploaded image",
    "checker.image.error.type": "Use a PNG, JPG or WebP image.",
    "checker.image.error.size": "The image is larger than 5 MB.",
    "checker.image.error.read": "This file could not be read. Try another image.",
    "checker.image.error.noQrOrText": "No QR code or readable text was found. Try a clearer screenshot or paste the message instead.",
    "checker.image.error.ocr": "Text reading failed. OCR needs internet on first use. Paste the message instead, or check your connection.",
    "checker.image.qrFirst": "We look for a QR code first. If there is none, we read English text from the screenshot.",
    "checker.image.progress": "Reading image... {percent}%",
    "checker.image.qrFound": "QR code found. Checking what it asks you to do.",
    "checker.image.ocrNote": "Text reading (OCR) uses a language pack that downloads on first use. QR decoding works offline.",
    // QR page
    "qr.title": "QR Code Check",
    "qr.subtitle": "Upload a QR image. We decode it and show what it will do before you pay.",
    "qr.uploadTitle": "Upload QR image",
    "qr.uploadHint": "PNG, JPG or WebP, up to 5 MB. A clear, close screenshot works best.",
    "qr.claimTitle": "What were you told this QR is for?",
    "qr.claim.receive": "Scan it to RECEIVE money",
    "qr.claim.pay": "I need to PAY this person or shop",
    "qr.claim.unsure": "I am not sure",
    "qr.claimText.label": "What did they say? (optional)",
    "qr.claimText.placeholder": "Example: Scan this QR to receive \u20B9500 refund",
    "qr.claimText.hint": "We compare this claim with what the QR really does.",
    "qr.analyse": "Decode and check QR",
    "qr.decoding": "Reading QR code...",
    "qr.error.noQr": "No QR code was found in this image. Use a clearer or larger QR image.",
    "qr.privacy": "Decoding happens in your browser. We do not contact the payee or verify their identity.",
    "qr.note": "A UPI QR code starts a payment from your account. Never scan one to receive money.",
    // Results
    "result.title": "Analysis result",
    "result.empty.title": "No analysis yet",
    "result.empty.desc": "Submit a message, UPI detail, image or QR code to see the result here.",
    "result.riskScore": "Risk score",
    "result.status": "Status",
    "result.category": "Scam category",
    "result.redFlags": "Detected red flags",
    "result.combos": "Risk combinations",
    "result.phrases": "Exact suspicious phrases",
    "result.phrasesHint": "Quoted from the content you submitted.",
    "result.recommendations": "What you should do",
    "result.limitsTitle": "Important limits",
    "result.noFindings": "No known scam patterns were found in this content.",
    "result.noRedFlagsTitle": "No red flags found by our rules",
    "result.noRedFlagsDesc": "That is a good sign, but it does not prove the content is safe. Stay careful if money, KYC or personal details are involved.",
    "result.standardLimit": "A low score does not guarantee safety. This tool gives risk signals, not a guarantee or a legal finding.",
    "result.whyTitle": "Why this result",
    "result.summary.low": "We found few or no known scam patterns. This result does not prove that the content is safe.",
    "result.summary.caution": "Some wording needs attention. Verify before you pay, click or share anything.",
    "result.summary.suspicious": "This matches several scam patterns. Treat it as unsafe until you verify it independently.",
    "result.summary.high": "This matches many strong scam patterns. Do not pay, click or share anything.",
    "result.input.message": "Source: text message",
    "result.input.payment": "Source: UPI payment details",
    "result.input.image": "Source: image",
    "result.input.qr": "Source: QR code",
    "result.analysedAt": "Checked on {date}",
    "result.redFlagsCount": "{count} flags",
    "result.redFlagCount": "{count} flag",
    "result.qrTitle": "QR code details",
    "result.qrType": "QR type",
    "result.qrPayee": "Payee name",
    "result.qrUpi": "UPI ID",
    "result.qrAmount": "Amount",
    "result.qrCurrency": "Currency",
    "result.qrNote": "Payment note",
    "result.qrRaw": "Decoded content",
    "result.qrIntent": "What this QR does",
    "result.qrClaim": "What you were told",
    "result.qrClaim.receive": "Scan to receive money",
    "result.qrClaim.pay": "Pay someone",
    "result.qrClaim.unsure": "Not sure",
    "result.qrClaimAmount": "Claimed amount",
    "result.qrNotSpecified": "Not specified",
    "result.qrUnknown": "Not provided",
    "result.qrDoesPay": "Starts a UPI payment from your account. If you approve it, money leaves your account.",
    "result.qrDoesMandate": "Sets up a UPI mandate or non-standard UPI request. Read it inside your UPI app before approving.",
    "result.qrDoesOther": "Contains a UPI request that is not a simple one-time payment.",
    "result.qrDoesNonUpi": "This is not a UPI payment QR code.",
    "result.qrWarningsTitle": "QR claim comparison",
    "level.low": "Low risk",
    "level.caution": "Caution",
    "level.suspicious": "Suspicious",
    "level.high": "High risk",
    "qrKind.upi_pay": "UPI payment QR",
    "qrKind.upi_mandate": "UPI mandate / autopay QR",
    "qrKind.upi_other": "Other UPI QR",
    "qrKind.url": "Website link",
    "qrKind.text": "Plain text",
    "qrSummary.receive_mismatch": "WARNING: This QR code appears to initiate a payment rather than receive money. If you scan and approve it, money will leave your account.",
    "qrSummary.amount_mismatch": "The QR asks you to pay \u20B9{qrAmount}, but you expected \u20B9{claimAmount}. Check with the payee before you approve.",
    "qrSummary.payment_confirmed": "This QR asks you to pay {payee}. Check the name and amount inside your UPI app before you approve.",
    "qrSummary.unsure": "This QR asks you to pay from your account. Only continue if you know and trust the payee.",
    "qrSummary.not_upi": "This is not a UPI payment QR code. We checked its content, but we cannot verify the website or sender.",
    "qrSummary.paymentNoPayee": "This QR asks you to pay, but the payee ID is missing or unreadable. Do not approve it.",
    // Indicator categories
    "indicator.urgency": "Urgency",
    "indicator.fake_kyc": "Fake KYC / credential request",
    "indicator.payment_fraud": "Payment fraud",
    "indicator.impersonation": "Impersonation",
    "indicator.suspicious_link": "Suspicious link",
    "indicator.lure": "Reward lure",
    "indicator.none": "No category",
    // Scam categories
    "scamType.fake_kyc": "Fake KYC",
    "scamType.electricity_scam": "Electricity disconnection scam",
    "scamType.fake_refund_qr": "Fake refund / QR scam",
    "scamType.lottery_prize": "Lottery or prize scam",
    "scamType.advance_fee_scam": "Advance fee scam",
    "scamType.job_investment_scam": "Job or investment scam",
    "scamType.impersonation": "Impersonation",
    "scamType.otp_pin_theft": "OTP or PIN theft",
    "scamType.suspicious_link": "Suspicious link",
    "scamType.suspicious_payment_request": "Suspicious payment request",
    "scamType.limited_offer": "Pressure offer",
    "scamType.normal_or_unclear": "No clear scam category",
    // Rule explanations
    "rules.urgency_account_block.title": "Threatens to block your account",
    "rules.urgency_account_block.explanation": "The message says your account will be blocked or suspended. Scammers use this threat to make you act without checking.",
    "rules.urgency_electricity_disconnect.title": "Threatens to disconnect electricity",
    "rules.urgency_electricity_disconnect.explanation": "It says your electricity will be cut off. Real electricity offices do not demand instant payment through a link or a personal number.",
    "rules.urgency_immediate_payment.title": "Demands immediate payment",
    "rules.urgency_immediate_payment.explanation": "It pushes you to pay or act within minutes. Pressure is used to stop you from checking the request.",
    "rules.urgency_last_warning.title": "Uses a 'last warning' or 'final notice' threat",
    "rules.urgency_last_warning.explanation": "It uses a last-chance warning. Real organisations usually give you time and official ways to respond.",
    "rules.urgency_kyc_today.title": "Asks you to complete KYC immediately",
    "rules.urgency_kyc_today.explanation": "It says KYC must be done today or at once. Urgency around KYC is a common scam tactic.",
    "rules.urgency_limited_offer.title": "Uses a limited-time offer",
    "rules.urgency_limited_offer.explanation": "It says the offer ends soon or only a few people can get it. This pressure is common in prize and offer scams. A limited offer alone does not prove fraud.",
    "rules.fake_kyc_suspension_threat.title": "Links KYC to account suspension",
    "rules.fake_kyc_suspension_threat.explanation": "It connects KYC with an account block or suspension. Banks do not ask you to update KYC through a link, call or message to avoid an instant block.",
    "rules.fake_kyc_request.title": "Asks for KYC update or verification",
    "rules.fake_kyc_request.explanation": "It asks you to update, verify or complete KYC. KYC requests can be genuine, but they should be checked inside the bank's official app or branch.",
    "rules.credential_otp_request.title": "Asks you to share an OTP",
    "rules.credential_otp_request.explanation": "It asks for a one-time password or verification code. A genuine bank, UPI app or government office never asks you to share an OTP.",
    "rules.credential_upi_pin_share.title": "Asks you to share your UPI PIN",
    "rules.credential_upi_pin_share.explanation": "It asks you to share, send or tell your UPI PIN. Your UPI PIN is only entered inside your own payment app and is never shared.",
    "rules.credential_upi_pin_enter.title": "Asks you to enter your UPI PIN",
    "rules.credential_upi_pin_enter.explanation": "It mentions entering a UPI PIN. Enter it only inside a trusted UPI app after you check the payee and amount. Never enter it on a link or for receiving money.",
    "rules.credential_bank_details_request.title": "Asks for bank login or card secrets",
    "rules.credential_bank_details_request.explanation": "It asks for a net banking password, ATM PIN, CVV or card details. Genuine staff never ask you to share these.",
    "rules.payment_pin_for_receiving.title": "Asks for a UPI PIN to receive money",
    "rules.payment_pin_for_receiving.explanation": "No UPI PIN is needed to receive money. A PIN debits your account. This is a direct attempt to make you approve a payment.",
    "rules.payment_qr_to_receive.title": "Says scanning a QR code will send you money",
    "rules.payment_qr_to_receive.explanation": "Scanning a UPI QR code starts a payment from your account. It never credits money to you.",
    "rules.payment_collect_refund.title": "Asks you to approve a request to get money",
    "rules.payment_collect_refund.explanation": "It says approving a collect or payment request will give you money. Approving a UPI request pays the requester; it does not pay you.",
    "rules.payment_collect_cancel_trick.title": "Uses the 'approve to cancel' collect request trick",
    "rules.payment_collect_cancel_trick.explanation": "It says you should approve a collect request to cancel or reverse it. Approving the request pays money from your account.",
    "rules.payment_refund_approve.title": "Asks you to approve something for a refund",
    "rules.payment_refund_approve.explanation": "It links a refund to approving a request, entering a PIN or scanning a QR code. Refunds are credited by the payer and need no approval or PIN from you.",
    "rules.payment_upfront_fee.title": "Asks for a fee before you get money",
    "rules.payment_upfront_fee.explanation": "It asks you to pay a fee, deposit or tax to receive a prize, refund, loan or job. Genuine prizes and refunds do not need an advance payment.",
    "rules.payment_unexpected_demand.title": "Makes an unexpected payment demand",
    "rules.payment_unexpected_demand.explanation": "It demands a payment you did not expect and adds pressure. Confirm the reason and payee through an official channel.",
    "rules.payment_link_request.title": "Points you to a link to pay or claim",
    "rules.payment_link_request.explanation": "It asks you to click a link to pay, update, claim or receive something. Open the official app instead of using a link from a message.",
    "rules.impersonation_bank_kyc_block.title": "Uses a bank name with a KYC or account-block demand",
    "rules.impersonation_bank_kyc_block.explanation": "It uses a bank name together with a block or KYC threat. Check the message inside your bank's official app; do not rely on the name in the text.",
    "rules.impersonation_bank_official.title": "Claims to be a bank official",
    "rules.impersonation_bank_official.explanation": "It claims to come from a bank official, manager or team. Real bank staff do not ask for OTP, PIN or passwords on a call or chat.",
    "rules.impersonation_customer_support.title": "Claims to be customer support",
    "rules.impersonation_customer_support.explanation": "It claims to be customer support for a bank or payment app. Contact support only through the official app or the number on your card.",
    "rules.impersonation_govt.title": "Uses a government authority threat",
    "rules.impersonation_govt.explanation": "It uses a government, police, tax or Aadhaar authority with a threat or payment demand. Verify notices on the official government website or at the office.",
    "rules.impersonation_electricity_dept.title": "Uses an electricity department name",
    "rules.impersonation_electricity_dept.explanation": "It uses an electricity board or department name with a payment or disconnection message. Check your bill only on the official electricity website or office.",
    "rules.impersonation_upi_handle.title": "UPI ID imitates a known provider",
    "rules.impersonation_upi_handle.explanation": "The UPI handle looks very close to a known handle, or the name copies a payment brand. This is a warning sign, not proof of fraud. Check the full ID character by character before paying.",
    "rules.kyc_link_request.title": "Includes a non-official link with a KYC request",
    "rules.kyc_link_request.explanation": "It combines KYC with a link that is not a known official bank domain. Do not open it; use the bank's official app.",
    "rules.link_shortener.title": "Uses a shortened link",
    "rules.link_shortener.explanation": "It uses a link shortener, which hides the real website address. Short links are also used for legitimate posts, so check before clicking.",
    "rules.link_ip_address.title": "Uses a raw IP address as a link",
    "rules.link_ip_address.explanation": "The link points to a number address instead of a named website. Real banks and government offices use their official domain names.",
    "rules.link_lookalike_domain.title": "Uses a look-alike website address",
    "rules.link_lookalike_domain.explanation": "The website address contains a well-known brand name but is not that brand's official domain. It may be an imitation.",
    "rules.link_suspicious_tld.title": "Uses an unusual website extension",
    "rules.link_suspicious_tld.explanation": "The website uses an extension often seen in spam. Many genuine sites use it too, so this adds only a small amount of risk.",
    "rules.link_obfuscated.title": "Hides the real website address",
    "rules.link_obfuscated.explanation": "The link uses a trick such as an '@' sign or encoded characters to hide where it really goes. Do not open it.",
    "rules.link_redirect.title": "Uses a redirect link",
    "rules.link_redirect.explanation": "The link carries another website address inside it. Redirects can be legitimate, but they hide the final destination.",
    "rules.lure_prize_winner.title": "Claims you won a prize or lottery",
    "rules.lure_prize_winner.explanation": "It says you won a lottery, lucky draw or prize. Genuine lotteries do not ask you to pay to claim a win.",
    "rules.lure_guaranteed_returns.title": "Promises guaranteed or easy returns",
    "rules.lure_guaranteed_returns.explanation": "It promises guaranteed, fixed or very high returns. Such promises are a warning sign of investment fraud.",
    "rules.qr_receive_claim_mismatch.title": "QR starts a payment, but you were told you would receive money",
    "rules.qr_receive_claim_mismatch.explanation": "The decoded QR is a UPI payment instruction that debits the scanner's account. It cannot send money to you.",
    "rules.qr_amount_mismatch.title": "QR amount differs from the expected amount",
    "rules.qr_amount_mismatch.explanation": "The amount in the QR code does not match the amount you expected. Check with the payee before approving.",
    "rules.qr_missing_payee.title": "QR has a missing or invalid payee ID",
    "rules.qr_missing_payee.explanation": "The payment request does not contain a valid UPI payee ID. We cannot show who would get the money.",
    "rules.qr_autopay_mandate.title": "QR is a mandate or non-standard UPI request",
    "rules.qr_autopay_mandate.explanation": "This is not a simple one-time payment QR. It may set up autopay or another UPI action. Read the details in your UPI app before approving.",
    // Combination explanations
    "combos.combo_kyc_urgency_link.title": "KYC demand, urgency and a link appear together",
    "combos.combo_kyc_urgency_link.explanation": "This combination is common in fake KYC scams. The urgency pushes you to open the link without checking.",
    "combos.combo_credential_with_context.title": "A secret is requested together with other warning signs",
    "combos.combo_credential_with_context.explanation": "A request for an OTP, PIN or password is more dangerous when it comes with urgency, authority or a payment demand.",
    "combos.combo_receive_money_trap.title": "A 'receive money' story is paired with a secret request",
    "combos.combo_receive_money_trap.explanation": "Offers to receive or refund money do not need an OTP or PIN. This combination is a strong sign of a payment scam.",
    "combos.combo_pin_for_receiving.title": "PIN request is tied to receiving money",
    "combos.combo_pin_for_receiving.explanation": "The message asks for a UPI PIN and talks about receiving money. A UPI PIN can only take money out of your account.",
    "combos.combo_utility_payment_pressure.title": "Disconnection threat is paired with instant payment",
    "combos.combo_utility_payment_pressure.explanation": "A threat to disconnect electricity, an instant payment demand and a link or caller form a common bill scam pattern.",
    "combos.combo_prize_fee.title": "A prize is paired with an advance fee",
    "combos.combo_prize_fee.explanation": "You are asked to pay before you can claim a prize. Genuine prizes do not work this way.",
    "combos.combo_authority_pressure.title": "Authority claim is paired with pressure or a request",
    "combos.combo_authority_pressure.explanation": "An organisation's name is used together with urgency, a payment demand or a request for a secret.",
    // Recommendations
    "rec.no_qr_or_collect": "Do not scan a QR code or approve a collect request to receive money. Scanning a UPI QR or approving a request sends money from your account.",
    "rec.dont_click_link": "Do not click the link. Open the organisation's official app, or type its official website address yourself.",
    "rec.never_share": "Never share your OTP, UPI PIN, CVV or banking password. No genuine bank, UPI app or government office asks for them.",
    "rec.credential_if_shared": "If you already shared an OTP, PIN or password, contact your bank immediately, block your card or UPI access if needed, and call 1930.",
    "rec.no_fee_for_reward": "Do not pay any fee, deposit or tax to get a prize, refund, loan or job.",
    "rec.verify_official": "Verify directly through your bank's official app, website or branch. Use the number printed on your card, not a number from the message.",
    "rec.use_official_number": "Contact the organisation only through its official app or website. Do not use phone numbers or links from the message.",
    "rec.pause_payment": "Do not pay yet. Confirm the payee and the reason for the payment inside your own app or through an official number.",
    "rec.emergency_1930": "If money has already left your account, call the cybercrime helpline 1930 and inform your bank without delay.",
    "rec.low_risk": "No strong scam patterns were found. Still pay only after you know who you are paying and why.",
    // Unverified notes and limits
    "unverified.RULE_BASED_LIMIT": "This is a rule-based check. It can miss new or unusual scam wording.",
    "unverified.LOW_SCORE_NOT_SAFE": "A low score does not guarantee safety. We only found few or no known warning signs.",
    "unverified.UNVERIFIED_UPI_KNOWN": "We recognise @{handle} as a handle used by {provider}. This does not prove that {id} belongs to {provider} or to the name shown.",
    "unverified.UNVERIFIED_UPI_UNKNOWN": "We do not recognise the handle @{handle} in our built-in list. That does not mean {id} is fraudulent. We cannot verify who owns it.",
    "unverified.UNVERIFIED_UPI_LOOKALIKE": "The handle @{handle} on {id} looks close to @{closest}. This is not proof of fraud. Confirm every character inside your payment app before paying.",
    "unverified.UNVERIFIED_MESSAGE_UPI_IDS": "The message contains {count} UPI ID(s). This check cannot confirm who owns them.",
    "unverified.UNVERIFIED_QR_PAYMENT": "A UPI QR code is a payment instruction. This check reads the instruction; it does not confirm whether the payee is honest or fraudulent.",
    "unverified.UNVERIFIED_QR_CLAIM_MISMATCH": "This warning is about the mismatch between what you were told and what the QR does. A UPI QR code is not proof of fraud by itself.",
    "unverified.UNVERIFIED_QR_NON_UPI": "This QR is not a UPI payment request. We can check its content, but we cannot verify the website or sender.",
    "unverified.UNVERIFIED_OCR_TEXT": "The text was read from your image by OCR (text recognition). Check that the text is correct before you rely on this result.",
    // Community reports
    "reports.title": "Community Scam Reports",
    "reports.subtitle": "Report suspicious UPI IDs or phone numbers. Reports are community-submitted and unverified.",
    "reports.unverifiedBanner": "Community reports are unverified. Do not treat a reported ID or number as confirmed fraud. Use reports as a warning to check twice.",
    "reports.formTitle": "Submit a report",
    "reports.upiId.label": "Suspicious UPI ID",
    "reports.upiId.placeholder": "name@bank",
    "reports.upiId.hint": "Example: name@bank. Provide a UPI ID, a phone number, or both.",
    "reports.phone.label": "Suspicious phone number",
    "reports.phone.placeholder": "9876543210",
    "reports.phone.hint": "Indian mobile number. It is shown masked in public lists.",
    "reports.category.label": "Scam category",
    "reports.category.placeholder": "Select a category",
    "reports.description.label": "What happened?",
    "reports.description.placeholder": "Describe the message or request in a few lines. Do not include your OTP, PIN, account number or other personal details.",
    "reports.description.hint": "10 to 500 characters. Do not include personal details.",
    "reports.reportDate.label": "Date of the report",
    "reports.submit": "Submit report",
    "reports.submitting": "Submitting report...",
    "reports.reset": "Clear form",
    "reports.privacy": "We do not collect your name, email or phone number. Reporter details are not stored.",
    "reports.error.identifiers": "Enter a UPI ID, a phone number, or both.",
    "reports.error.upiId": "Enter a valid UPI ID, like name@bank.",
    "reports.error.phone": "Enter a valid 10-digit Indian mobile number.",
    "reports.error.category": "Choose a scam category.",
    "reports.error.description": "Add a short description of 10 to 500 characters.",
    "reports.error.reportDate": "Enter a valid date that is not in the future.",
    "reports.error.generic": "The report could not be submitted. Check your connection and try again.",
    "reports.error.rateLimited": "Too many reports were sent from this device. Wait a few minutes and try again.",
    "reports.error.network": "The report server is not reachable. Check your connection and try again.",
    "reports.success.title": "Report received",
    "reports.success.desc": "Thank you. Your report is now in the community database and is marked as unverified.",
    "reports.success.duplicateTitle": "This report already exists",
    "reports.success.duplicate": "A report for this UPI ID or phone number and category was received in the last 24 hours. We did not add a duplicate.",
    "reports.success.again": "Submit another report",
    "reports.success.dashboard": "View community dashboard",
    "reports.recent.title": "Recent community reports",
    "reports.recent.totalLabel": "Community reports so far",
    "reports.recent.empty": "No reports yet. Be the first to report a suspicious UPI ID or phone number.",
    "reports.recent.viewDashboard": "Open community dashboard",
    "reports.recent.noDescription": "No description provided.",
    "reports.recent.reportedOn": "Reported {date}",
    "reports.recent.upi": "UPI ID",
    "reports.recent.phone": "Phone",
    "reports.recent.loading": "Loading recent reports...",
    "reports.recent.error": "Could not load community reports. Make sure the report server is running.",
    // Dashboard
    "dashboard.title": "Community Dashboard",
    "dashboard.subtitle": "Live totals from reports submitted here. Every report is community-submitted and unverified.",
    "dashboard.unverified": "Reports are unverified. Do not treat a reported ID or number as confirmed fraud.",
    "dashboard.loading": "Loading community reports...",
    "dashboard.error": "Could not load community data. Check that the report server is running and try again.",
    "dashboard.retry": "Try again",
    "dashboard.refresh": "Refresh data",
    "dashboard.totalReports": "Total reports",
    "dashboard.last7": "Reports in the last 7 days",
    "dashboard.uniqueUpi": "UPI IDs reported",
    "dashboard.uniquePhones": "Phone numbers reported",
    "dashboard.empty.title": "No community reports yet",
    "dashboard.empty.desc": "This dashboard shows only real submitted reports. As soon as someone submits a report, it will appear here.",
    "dashboard.empty.cta": "Submit the first report",
    "dashboard.categories.title": "Scam category distribution",
    "dashboard.categories.subtitle": "Share of reports by category",
    "dashboard.activity.title": "Reporting activity",
    "dashboard.activity.subtitle": "Reports submitted in the last 14 days (India time)",
    "dashboard.topUpi.title": "Most reported UPI IDs",
    "dashboard.topPhones.title": "Frequently reported phone numbers",
    "dashboard.table.identifier": "Identifier",
    "dashboard.table.category": "Top category",
    "dashboard.table.reports": "Reports",
    "dashboard.table.lastReported": "Last reported",
    "dashboard.noData": "No data to show yet.",
    "dashboard.maskedNote": "Phone numbers are masked to protect privacy.",
    "dashboard.chart.aria": "Bar chart of reports per day for the last 14 days. Total: {total}.",
    "dashboard.donut.aria": "Donut chart of scam categories. {summary}",
    "dashboard.dayTotal": "{date}: {count} reports",
    "dashboard.dayTotalOne": "{date}: {count} report",
    "dashboard.reportCountOne": "{count} report",
    "dashboard.reportCountMany": "{count} reports",
    "dashboard.noActivity": "No reports in this period.",
    // Report categories
    "reportCategory.fake_kyc": "Fake KYC",
    "reportCategory.electricity_scam": "Electricity bill scam",
    "reportCategory.fake_refund_qr": "Fake refund / QR scam",
    "reportCategory.lottery_prize": "Lottery or prize scam",
    "reportCategory.job_investment_scam": "Job or investment scam",
    "reportCategory.impersonation": "Impersonation",
    "reportCategory.otp_pin_theft": "OTP or PIN theft",
    "reportCategory.suspicious_link": "Suspicious link",
    "reportCategory.suspicious_payment_request": "Suspicious payment request",
    "reportCategory.other": "Other",
    // Copy report helper
    "copy.title": "UPI Rakshak - Analysis report",
    "copy.generatedBy": "Generated by UPI Rakshak",
    // Not found
    "notFound.title": "Page not found",
    "notFound.desc": "The page you asked for does not exist. Use the links below to continue.",
    // Voice input and voice output
    "voice.input.label": "Voice input",
    "voice.input.start": "Speak message",
    "voice.input.stop": "Stop listening",
    "voice.input.listening": "Listening... Speak now",
    "voice.input.help": "Speak the suspicious message. The words are added to the text box. Check the text before you analyse it.",
    "voice.input.unsupported": "Voice input is not supported in this browser. Type the message instead.",
    "voice.input.langNote": "Voice input works best in English, Hindi and Telugu. Other languages work when your browser supports them. You can always type.",
    "voice.input.error.denied": "Microphone access was blocked. Allow microphone permission, or type the message instead.",
    "voice.input.error.noSpeech": "No speech was detected. Try again or type the message instead.",
    "voice.input.error.network": "Speech recognition needs an internet connection in this browser. Type the message instead.",
    "voice.input.error.generic": "Voice input could not start. Type the message instead.",
    "voice.output.listen": "Read result aloud",
    "voice.output.stop": "Stop reading",
    "voice.output.reading": "Reading the result aloud...",
    "voice.output.unsupported": "Voice output is not supported in this browser.",
    "voice.output.langNote": "Speech uses the voice for {language} when your device has one. Otherwise it uses the closest voice available.",
    "voice.output.error": "Speech could not start on this device.",
    // Explainable scoring
    "result.howTitle": "How this score was calculated",
    "result.rulePoints": "Rule points",
    "result.comboPoints": "Combination points",
    "result.modelPoints": "Model points",
    "result.finalScore": "Final score",
    "result.scoreCapped": "The total was capped at 100.",
    "result.finalReasonTitle": "Reason for the final classification",
    "result.finalReason": "The final score is {score}. Under the current thresholds, this score gives the level {level}.",
    "result.thresholds": "Current thresholds: Low risk up to {low}, Caution up to {caution}, Suspicious up to {suspicious}, High risk above {suspicious}.",
    "result.evidenceLabel": "Evidence",
    "result.modelTitle": "Text classification model",
    "result.model.notActive": "Not active in this build",
    "result.model.notActiveDesc": "No free text-classification model is configured. This result uses the rule-based engine only. Scores come from the rules and combinations shown here.",
    "result.model.active": "Model: {name}",
    "result.model.classification": "Model classification",
    "result.model.confidence": "Model confidence",
    "result.model.confidenceNote": "Model confidence is how sure the model is about its own label. It is not the probability of fraud.",
    "result.model.contribution": "Model points added: +{points}",
    "result.model.guardrail": "The model can add a small number of points only. It cannot remove rule findings or lower a high-risk result.",
    "result.model.error": "The model could not run for this check. Only the rules were used.",
    "result.model.label.scam_like": "Scam-like wording",
    "result.model.label.neutral": "No strong signal",
    // False-positive and false-negative feedback
    "feedback.title": "Was this result wrong?",
    "feedback.desc": "Send feedback to the review queue. Feedback does not change this score and is not used to train a model automatically.",
    "feedback.option.falsePositive": "Incorrectly flagged as suspicious",
    "feedback.option.falsePositiveDesc": "This message is safe or normal, but the result was Suspicious or High risk.",
    "feedback.option.falseNegative": "Suspicious message was classified as safe",
    "feedback.option.falseNegativeDesc": "This message looks like a scam, but the result was Low risk or Caution.",
    "feedback.reason.label": "Reason (optional)",
    "feedback.reason.placeholder": "Tell us why this result is wrong. Do not include OTP, PIN, account number or personal details.",
    "feedback.submit": "Send feedback",
    "feedback.submitting": "Sending feedback...",
    "feedback.required": "Choose one option before you send.",
    "feedback.privacy": "We store the checked content, the result and your reason for review. Do not include personal secrets.",
    "feedback.success.title": "Feedback saved for review",
    "feedback.success.desc": "Reference {id}. Saved on {date}. A reviewer can check this case. This does not change the score automatically.",
    "feedback.error.generic": "Feedback could not be sent. Try again later.",
    "feedback.error.network": "The server could not be reached. Try again later.",
    "feedback.error.rateLimited": "Too many feedback entries were sent from this device. Wait a few minutes and try again.",
    "feedback.category.false_positive": "Incorrectly flagged as suspicious",
    "feedback.category.false_negative": "Suspicious message classified as safe",
    // Reviewer dashboard
    "review.title": "Review and feedback",
    "review.subtitle": "Report a wrong result and help reviewers check misclassifications. Community feedback is not proof.",
    "review.publicTitle": "Report a wrong result",
    "review.publicDesc": 'First check a message, QR code or UPI detail. Then open the result and choose "Was this result wrong?".',
    "review.lastResult": "Last checked result in this session",
    "review.openResult": "Open last result",
    "review.goChecker": "Open the scam checker",
    "review.adminTitle": "Reviewer access",
    "review.adminDesc": "Authorised reviewers can open the review queue with the access key configured on the server.",
    "review.token.label": "Reviewer access key",
    "review.token.placeholder": "Enter the access key",
    "review.token.submit": "Open review queue",
    "review.token.loading": "Checking access...",
    "review.token.logout": "Close reviewer session",
    "review.token.notConfigured": "Reviewer access is not configured on this server. Set RAKSHAK_ADMIN_TOKEN and restart the server.",
    "review.token.wrong": "The access key is not correct.",
    "review.token.privacy": "The access key is kept only in this browser tab session.",
    "review.stats.pending": "Pending reviews",
    "review.stats.falsePositives": "Confirmed false positives",
    "review.stats.falseNegatives": "Confirmed false negatives",
    "review.stats.reviewed": "Reviewed cases",
    "review.patterns.title": "Most frequently misclassified patterns",
    "review.patterns.empty": "No reviewed misclassification with rules yet.",
    "review.patterns.countOne": "{count} case",
    "review.patterns.countMany": "{count} cases",
    "review.filter.all": "All",
    "review.filter.pending": "Pending",
    "review.filter.falsePositives": "Confirmed false positives",
    "review.filter.falseNegatives": "Confirmed false negatives",
    "review.filter.reviewed": "Reviewed",
    "review.queue.title": "Review queue",
    "review.queue.empty": "No cases in this view.",
    "review.queue.loading": "Loading review queue...",
    "review.queue.error": "Could not load the review queue.",
    "review.case.reference": "Analysis reference",
    "review.case.submitted": "Submitted {date}",
    "review.case.message": "Original message",
    "review.case.rules": "Detected rules",
    "review.case.noRules": "No rules were triggered.",
    "review.case.analysis": "Risk score and level",
    "review.case.model": "Model",
    "review.case.modelNotActive": "Model not active",
    "review.case.status.pending": "Pending review",
    "review.case.status.correct": "Classification correct",
    "review.case.status.incorrect": "Classification incorrect",
    "review.case.noteLabel": "Review note (optional)",
    "review.case.notePlaceholder": "What did you check?",
    "review.case.adjustLabel": "Suggested rule adjustment (optional)",
    "review.case.adjustPlaceholder": "For example: lower the weight of a rule, or add a new phrase",
    "review.case.markCorrect": "Mark classification correct",
    "review.case.markIncorrect": "Mark classification incorrect",
    "review.case.saving": "Saving review...",
    "review.case.saveError": "The review could not be saved.",
    "review.case.reviewedAt": "Reviewed {date}",
    "review.case.suggestion": "Suggested adjustment",
    "review.case.note": "Reviewer note",
    "review.case.feedback": "User feedback",
    "review.case.feedbackReason": "User reason",
    "review.case.noReason": "No reason given.",
    "review.case.inputType": "Input type"
  };

  // src/extension/engineEntry.ts
  function label(key, params) {
    const template = en[key] ?? key;
    if (!params) return template;
    return template.replace(
      /\{(\w+)\}/g,
      (whole, name) => name in params ? String(params[name]) : whole
    );
  }
  return __toCommonJS(engineEntry_exports);
})();

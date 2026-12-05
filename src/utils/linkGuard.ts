export type LinkVerdict = "OFFICIAL" | "UNVERIFIED" | "DANGEROUS";

export interface LinkAnalysisResult {
  rawUrl: string;
  hostname: string;
  registrableDomain: string;
  verdict: LinkVerdict;
  verdictLabel: string;
  reasons: string[];
  advice: string;
  isApk: boolean;
  isShortener: boolean;
  isInviteLink: boolean;
}

export const OFFICIAL_ROOT_DOMAINS: readonly string[] = [
  "sbi.co.in",
  "onlinesbi.sbi",
  "sbi.bank.in",
  "hdfcbank.com",
  "hdfcbank.net",
  "icicibank.com",
  "axisbank.com",
  "kotak.com",
  "pnbindia.in",
  "bankofbaroda.in",
  "canarabank.com",
  "unionbankofindia.co.in",
  "incometax.gov.in",
  "uidai.gov.in",
  "npci.org.in",
  "rbi.org.in",
  "cybercrime.gov.in",
  "sancharsaathi.gov.in",
  "india.gov.in",
  "indiapost.gov.in",
  "trai.gov.in",
  "epfindia.gov.in",
  "digilocker.gov.in",
  "irctc.co.in",
  "fedex.com",
  "dhl.com",
  "bluedart.com",
];

const TWO_PART_SUFFIXES = new Set([
  "co.in",
  "gov.in",
  "org.in",
  "nic.in",
  "ac.in",
  "edu.in",
  "net.in",
  "res.in",
  "co.uk",
  "org.uk",
  "gov.uk",
  "com.au",
  "co.jp",
]);

const URL_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "rb.gy",
  "cutt.ly",
  "is.gd",
  "ow.ly",
  "shorturl.at",
  "tiny.cc",
  "rebrand.ly",
  "s.id",
  "lnkd.in",
  "v.gd",
  "buff.ly",
  "tr.ee",
]);

const RISKY_TLDS = new Set([
  "xyz",
  "top",
  "click",
  "icu",
  "live",
  "vip",
  "buzz",
  "club",
  "work",
  "loan",
  "win",
  "tk",
  "ml",
  "ga",
  "cf",
  "gq",
  "site",
  "online",
  "shop",
  "cam",
  "rest",
  "monster",
]);

const BRAND_KEYWORDS = [
  "sbi",
  "onlinesbi",
  "hdfc",
  "icici",
  "axis",
  "kotak",
  "pnb",
  "rbi",
  "npci",
  "upi",
  "bhim",
  "uidai",
  "aadhaar",
  "incometax",
  "cybercrime",
  "sancharsaathi",
  "indiapost",
  "trai",
  "fedex",
  "bluedart",
  "dhl",
  "paytm",
  "phonepe",
  "gpay",
];

export function extractUrlsFromText(text: string): string[] {
  const regex = /(?:https?:\/\/|www\.)[^\s<>"')\]}]+|[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s<>"')\]}]*)?/gi;
  const matches = text.match(regex) ?? [];
  const results: string[] = [];
  const seen = new Set<string>();

  for (const raw of matches) {
    const cleaned = raw.replace(/[.,!?;:]+$/, "");
    // Filter out pure decimal numbers like 4.5 or 3.000
    if (/^\d+(?:\.\d+)+$/.test(cleaned) && !cleaned.includes("/")) {
      continue;
    }
    const lower = cleaned.toLowerCase();
    // Must contain a plausible domain TLD (letters >= 2) or explicit http(s)://
    const hasScheme = /^https?:\/\//i.test(cleaned);
    const hasAlphaTld = /\.[a-z]{2,}(?:[\/:?#]|$)/i.test(cleaned);
    if (!hasScheme && !hasAlphaTld) {
      continue;
    }
    if (!seen.has(lower)) {
      seen.add(lower);
      results.push(cleaned);
    }
  }
  return results;
}

export function getRegistrableDomain(hostname: string): string {
  const clean = hostname.toLowerCase().replace(/\.$/, "");
  if (!clean) return "";
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(clean) || clean.includes(":")) {
    return clean;
  }
  const parts = clean.split(".").filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (TWO_PART_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    return `${parts[parts.length - 3]}.${lastTwo}`;
  }
  return lastTwo;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return Math.abs(m - n);
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function normalizeHomoglyphs(domain: string): string {
  return domain
    .toLowerCase()
    .replace(/rn/g, "m")
    .replace(/vv/g, "w")
    .replace(/0/g, "o")
    .replace(/1/g, "l")
    .replace(/3/g, "e")
    .replace(/5/g, "s");
}

function isOfficialDomain(registrableDomain: string, hostname: string): boolean {
  return OFFICIAL_ROOT_DOMAINS.some(
    (official) =>
      registrableDomain === official ||
      hostname === official ||
      hostname.endsWith(`.${official}`)
  );
}

export function analyzeUrl(rawInput: string, contextText = ""): LinkAnalysisResult {
  const trimmed = rawInput.trim().replace(/[.,!?;:]+$/, "");
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let hostname = "";
  let pathname = "";
  let hasAtTrick = false;

  try {
    const parsed = new URL(withScheme);
    hostname = parsed.hostname.toLowerCase();
    pathname = parsed.pathname.toLowerCase();
    hasAtTrick = Boolean(parsed.username || parsed.password || trimmed.includes("@"));
  } catch {
    // Fallback parse if malformed
    const withoutScheme = trimmed.replace(/^https?:\/\//i, "");
    const hostPart = withoutScheme.split("/")[0] ?? "";
    hasAtTrick = hostPart.includes("@");
    hostname = (hostPart.split("@").pop() ?? "").split(":")[0].toLowerCase();
    pathname = withoutScheme.slice(hostPart.length).toLowerCase();
  }

  const registrableDomain = getRegistrableDomain(hostname);
  const reasons: string[] = [];

  const isIpHost =
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");
  const isPunycode = hostname.includes("xn--");
  const isShortener = URL_SHORTENERS.has(registrableDomain) || URL_SHORTENERS.has(hostname);
  const isApk = /\.apk(?:$|\?)/i.test(trimmed) || pathname.endsWith(".apk");
  const isInviteLink =
    registrableDomain === "t.me" ||
    registrableDomain === "telegram.me" ||
    hostname === "chat.whatsapp.com" ||
    hostname === "wa.me";

  const tld = registrableDomain.split(".").pop() ?? "";
  const isRiskyTld = RISKY_TLDS.has(tld);
  const official = isOfficialDomain(registrableDomain, hostname);

  if (hasAtTrick) {
    reasons.push(
      "Contains '@' in the web address — a classic trick to hide the real website after '@'."
    );
  }
  if (isIpHost) {
    reasons.push("Uses a raw IP address instead of a real bank or government domain.");
  }
  if (isPunycode) {
    reasons.push(
      "Uses punycode (xn--) characters that can disguise fake look-alike letters."
    );
  }
  if (isApk) {
    reasons.push(
      "Direct .apk app download link — installing apps from links can let scammers control your phone."
    );
  }
  if (isShortener) {
    reasons.push(
      "URL shortener hides the real destination until after you tap it."
    );
  }

  let isLookalike = false;
  if (!official && registrableDomain) {
    const normReg = normalizeHomoglyphs(registrableDomain);
    for (const off of OFFICIAL_ROOT_DOMAINS) {
      const dist = levenshtein(registrableDomain, off);
      const normDist = levenshtein(normReg, off);
      const offLabel = off.split(".")[0];
      const regLabel = registrableDomain.split(".")[0];
      const labelDist = levenshtein(normalizeHomoglyphs(regLabel), offLabel);

      if ((dist > 0 && dist <= 2) || (normDist <= 2 && registrableDomain !== off) || (offLabel.length >= 4 && labelDist > 0 && labelDist <= 1)) {
        isLookalike = true;
        reasons.push(
          `Look-alike spelling close to official domain "${off}".`
        );
        break;
      }
    }

    // Subdomain / brand-name stuffing check (e.g. sbi.co.in.verify-user.xyz or hdfcbank.kyc-update.top)
    const matchedBrand = BRAND_KEYWORDS.find((kw) => hostname.includes(kw));
    if (matchedBrand && !isShortener) {
      isLookalike = true;
      reasons.push(
        `Contains "${matchedBrand}" in the address, but the real owner domain is "${registrableDomain}", NOT an official site.`
      );
    }
  }

  if (isRiskyTld && !official) {
    reasons.push(`Uses a high-risk domain ending (.${tld}) often seen in phishing.`);
  }

  if (isInviteLink) {
    const lowerCtx = `${contextText} ${trimmed}`.toLowerCase();
    const hasJobOrInvest =
      /job|task|earn|salary|invest|trading|stock|vip|profit|commission|deposit|like\s+video/i.test(
        lowerCtx
      );
    if (hasJobOrInvest) {
      reasons.push(
        "Telegram or WhatsApp group invite paired with job, task, or investment promises — common task-scam funnel."
      );
    } else {
      reasons.push(
        "Chat group invite link — verify who sent it before joining."
      );
    }
  }

  let verdict: LinkVerdict = "UNVERIFIED";
  let verdictLabel = "Unverified Link — Do Not Tap Blindly";

  if (
    isApk ||
    hasAtTrick ||
    isIpHost ||
    isPunycode ||
    isLookalike ||
    (isRiskyTld && reasons.length > 0) ||
    (isInviteLink && reasons.some((r) => r.includes("task-scam")))
  ) {
    verdict = "DANGEROUS";
    verdictLabel = "Dangerous Look-Alike or High-Risk Link";
  } else if (official && reasons.length === 0) {
    verdict = "OFFICIAL";
    verdictLabel = "Looks Like an Official Domain";
    reasons.push(
      `Registrable domain "${registrableDomain}" matches PauseShield's verified Indian bank/government list.`
    );
  } else if (isShortener) {
    verdict = "UNVERIFIED";
    verdictLabel = "Hidden Destination (Shortened Link)";
  } else if (!official) {
    reasons.push(
      `"${registrableDomain}" is not on the verified bank or government list.`
    );
  }

  return {
    rawUrl: trimmed,
    hostname: hostname || trimmed,
    registrableDomain: registrableDomain || hostname || trimmed,
    verdict,
    verdictLabel,
    reasons,
    advice: "Type the bank's website yourself or open its official app instead.",
    isApk,
    isShortener,
    isInviteLink,
  };
}

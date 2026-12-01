const STORAGE_KEY = "altair-affiliate-referral";
const REFERRAL_WINDOW_MS = 60 * 24 * 60 * 60 * 1000;
const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9-]{4,32}$/;

interface SavedReferral {
  code: string;
  capturedAt: string;
  expiresAt: number;
}

export function createSavedReferral(code: string, capturedAtMs = Date.now()): SavedReferral {
  return {
    code: code.toUpperCase(),
    capturedAt: new Date(capturedAtMs).toISOString(),
    expiresAt: capturedAtMs + REFERRAL_WINDOW_MS,
  };
}

export function referralHasExpired(expiresAt: number, now = Date.now()): boolean {
  return !Number.isFinite(expiresAt) || expiresAt <= now;
}

export function captureReferralFromCurrentUrl() {
  if (typeof window === "undefined") return;

  const code = new URLSearchParams(window.location.search).get("ref")?.trim();
  if (!code || !REFERRAL_CODE_PATTERN.test(code)) return;

  const referral = createSavedReferral(code);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(referral));
  } catch {
    // Referral capture is optional when browser storage is unavailable.
  }
}

export function getStoredReferralCode(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const referral = JSON.parse(raw) as Partial<SavedReferral>;
    if (
      typeof referral.code !== "string" ||
      !REFERRAL_CODE_PATTERN.test(referral.code) ||
      typeof referral.expiresAt !== "number" ||
      referralHasExpired(referral.expiresAt) ||
      typeof referral.capturedAt !== "string"
    ) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return referral.code.toUpperCase();
  } catch {
    return null;
  }
}
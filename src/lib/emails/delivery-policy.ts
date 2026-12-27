export type DeliveryResult =
  | { ok: true; provider: "resend" | "brevo"; id: string }
  | { ok: false; provider: "resend" | "brevo"; error: string; statusCode?: number | null };

type DeliveryDependencies = {
  sendResend: () => Promise<DeliveryResult>;
  sendBrevo: () => Promise<DeliveryResult>;
  wait: () => Promise<void>;
};

export async function deliverEmail(
  mode: "auto" | "brevo",
  brevoConfigured: boolean,
  { sendResend, sendBrevo, wait }: DeliveryDependencies,
): Promise<DeliveryResult> {
  if (mode === "brevo") {
    return brevoConfigured
      ? sendBrevo()
      : { ok: false, provider: "brevo", error: "brevo_not_configured" };
  }

  let result = await sendResend();
  if (!result.ok && result.statusCode === 429 && result.error === "rate_limit_exceeded") {
    await wait();
    result = await sendResend();
  }
  if (
    !result.ok &&
    brevoConfigured &&
    result.statusCode === 429 &&
    (result.error === "daily_quota_exceeded" || result.error === "monthly_quota_exceeded")
  ) {
    return sendBrevo();
  }
  return result;
}

export function nextUtcMidnight(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

export function isOverrideActive(until: string | null, now = Date.now()): boolean {
  return until !== null && new Date(until).getTime() > now;
}

export function parseSender(from: string): { name: string; email: string } {
  const match = from.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  if (!match) return { name: "Sidedock", email: from.trim() };
  return { name: match[1].replace(/^"|"$/g, "") || "Sidedock", email: match[2].trim() };
}

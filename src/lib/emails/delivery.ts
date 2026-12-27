import { resend, EMAIL_FROM } from "@/lib/resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { deliverEmail, isOverrideActive, parseSender, type DeliveryResult } from "./delivery-policy";

type Email = {
  to: string;
  subject: string;
  html: string;
};

const BREVO_API = "https://api.brevo.com/v3";
const KEEP_ALIVE_INTERVAL_MS = 24 * 3_600_000;
let lastKeepAliveAt = 0;

export function isBrevoConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY);
}

// Brevo는 90일 동안 성공한 호출이 없는 API 키를 비활성화하므로, 서버 인스턴스마다 하루 한 번 조회합니다.
async function keepBrevoKeyAlive(): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey || Date.now() - lastKeepAliveAt < KEEP_ALIVE_INTERVAL_MS) return;
  lastKeepAliveAt = Date.now();
  try {
    const response = await fetch(`${BREVO_API}/smtp/statistics/aggregatedReport?days=1`, {
      headers: { "api-key": apiKey, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) console.error("[email] Brevo key check failed", { statusCode: response.status });
  } catch (error) {
    console.error("[email] Brevo key check failed", { error: error instanceof Error ? error.name : "unknown_error" });
  }
}

async function sendViaResend(email: Email): Promise<DeliveryResult> {
  const { data, error } = await resend.emails.send({ from: EMAIL_FROM, ...email });
  if (error) return { ok: false, provider: "resend", error: error.name, statusCode: error.statusCode };
  if (!data?.id) return { ok: false, provider: "resend", error: "missing_message_id" };
  return { ok: true, provider: "resend", id: data.id };
}

export async function sendViaBrevo(email: Email): Promise<DeliveryResult> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return { ok: false, provider: "brevo", error: "brevo_not_configured" };

  try {
    const response = await fetch(`${BREVO_API}/smtp/email`, {
      method: "POST",
      headers: { "api-key": apiKey, accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        sender: parseSender(EMAIL_FROM),
        to: [{ email: email.to }],
        subject: email.subject,
        htmlContent: email.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json().catch(() => null)) as { messageId?: string; code?: string } | null;
    if (!response.ok) {
      return { ok: false, provider: "brevo", error: body?.code ?? "request_failed", statusCode: response.status };
    }
    if (!body?.messageId) return { ok: false, provider: "brevo", error: "missing_message_id" };
    return { ok: true, provider: "brevo", id: body.messageId };
  } catch (error) {
    return { ok: false, provider: "brevo", error: error instanceof Error ? error.name : "unknown_error" };
  }
}

export async function sendEmail(email: Email, category: string): Promise<void> {
  try {
    const brevoConfigured = isBrevoConfigured();
    let mode: "auto" | "brevo" = "auto";
    if (brevoConfigured) {
      const { data, error } = await createAdminClient()
        .from("email_delivery_settings")
        .select("fallback_override_until")
        .eq("id", true)
        .single();
      if (error) {
        console.error("[email] delivery settings lookup failed", { code: error.code });
      } else if (isOverrideActive(data.fallback_override_until)) {
        mode = "brevo";
      }
    }

    const keepAlive = keepBrevoKeyAlive();
    const result = await deliverEmail(mode, brevoConfigured, {
      sendResend: () => sendViaResend(email),
      sendBrevo: () => {
        console.info("[email] routing to Brevo", { category, reason: mode === "brevo" ? "manual_override" : "resend_quota" });
        return sendViaBrevo(email);
      },
      wait: () => new Promise((resolve) => setTimeout(resolve, 1100)),
    });
    await keepAlive;
    if (result.ok) {
      console.info("[email] accepted", { category, provider: result.provider, messageId: result.id });
    } else {
      console.error("[email] send failed", { category, provider: result.provider, error: result.error, statusCode: result.statusCode });
    }
  } catch (error) {
    console.error("[email] send failed", { category, error: error instanceof Error ? error.name : "unknown_error" });
  }
}

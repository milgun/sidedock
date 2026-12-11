import type { ProductPartnership } from "@/types";

export const PARTNER_REF_COOKIE = "sd_ref";
export const PARTNER_REF_MAX_AGE_SECONDS = 90 * 24 * 3600;

const KST_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

// 활성화 상태이고 현재 시각이 노출 기간 안에 있을 때만 제휴로 취급한다.
export function isPartnershipActive(
  partnership: Pick<ProductPartnership, "is_enabled" | "starts_at" | "ends_at">,
  nowMs = Date.now()
): boolean {
  return (
    partnership.is_enabled &&
    new Date(partnership.starts_at).getTime() <= nowMs &&
    new Date(partnership.ends_at).getTime() > nowMs
  );
}

export function toExternalUrl(value: string): string {
  const trimmed = value.trim();
  return /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

// 리다이렉트 대상은 http(s)만 허용한다. 그 외 스킴이나 잘못된 주소는 null.
export function toSafeHttpUrl(value: string): string | null {
  try {
    const url = new URL(toExternalUrl(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

// 한국시간 기준 "YYYY-MM-DDTHH:mm" (datetime-local 값)을 ISO 문자열로 바꾼다.
export function kstInputToIso(kst: string): string | null {
  if (!KST_DATETIME.test(kst)) return null;
  const date = new Date(`${kst}:00+09:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

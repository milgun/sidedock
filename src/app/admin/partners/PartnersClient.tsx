"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  deletePartnership,
  savePartnership,
  searchProductsForPartnership,
  setPartnershipEnabled,
  type PartnershipInput,
  type ProductSearchResult,
} from "@/lib/actions/partnership";
import type { AdminProductPartnership } from "@/types";

const KST_OFFSET_MS = 9 * 3_600_000;

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-navy-800 dark:border-navy-700 dark:text-slate-100 dark:placeholder-slate-500";

function toKstInput(iso: string) {
  return new Date(new Date(iso).getTime() + KST_OFFSET_MS).toISOString().slice(0, 16);
}

function formatKst(iso: string) {
  return toKstInput(iso).replace("T", " ");
}

function emptyForm(nowMs: number): PartnershipInput {
  return {
    productId: "",
    partner_name: "",
    referral_code: "",
    benefit_text: "",
    destination_url: "",
    starts_at: toKstInput(new Date(nowMs).toISOString()),
    ends_at: toKstInput(new Date(nowMs + 30 * 24 * 3_600_000).toISOString()),
    is_enabled: true,
  };
}

function toForm(partnership: AdminProductPartnership): PartnershipInput {
  return {
    productId: partnership.product_id,
    partner_name: partnership.partner_name,
    referral_code: partnership.referral_code ?? "",
    benefit_text: partnership.benefit_text ?? "",
    destination_url: partnership.destination_url ?? "",
    starts_at: toKstInput(partnership.starts_at),
    ends_at: toKstInput(partnership.ends_at),
    is_enabled: partnership.is_enabled,
  };
}

function getStatus(partnership: AdminProductPartnership, nowMs: number) {
  if (!partnership.is_enabled) return { label: "비활성", cls: "bg-slate-100 text-slate-500 dark:bg-navy-800 dark:text-slate-400" };
  if (new Date(partnership.ends_at).getTime() <= nowMs) return { label: "종료", cls: "bg-slate-100 text-slate-500 dark:bg-navy-800 dark:text-slate-400" };
  if (new Date(partnership.starts_at).getTime() > nowMs) return { label: "예약", cls: "bg-amber-100 text-amber-700" };
  return { label: "노출 중", cls: "bg-green-100 text-green-700" };
}

export default function PartnersClient({ partnerships }: { partnerships: AdminProductPartnership[] }) {
  const router = useRouter();
  const [nowMs] = useState(() => Date.now());
  const [form, setForm] = useState<PartnershipInput | null>(null);
  const [productName, setProductName] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProductSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof PartnershipInput) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((current) => (current ? { ...current, [key]: event.target.value } : current));

  const openNew = () => {
    setError(null);
    setIsEditing(false);
    setProductName("");
    setSearchQuery("");
    setSearchResults(null);
    setForm(emptyForm(nowMs));
  };

  const openEdit = (partnership: AdminProductPartnership) => {
    setError(null);
    setIsEditing(true);
    setProductName(partnership.product?.name ?? "");
    setForm(toForm(partnership));
  };

  const closeForm = () => {
    setForm(null);
    setSearchResults(null);
  };

  const handleSearch = async () => {
    setSearching(true);
    setError(null);
    const result = await searchProductsForPartnership(searchQuery);
    setSearching(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSearchResults(result.products);
  };

  const handlePickProduct = (product: ProductSearchResult) => {
    setForm((current) => (current ? { ...current, productId: product.id } : current));
    setProductName(product.name);
    setSearchResults(null);
    setSearchQuery("");
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    const result = await savePartnership(form);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    closeForm();
    router.refresh();
  };

  const handleToggle = async (partnership: AdminProductPartnership) => {
    setProcessing(partnership.id);
    setError(null);
    const result = await setPartnershipEnabled(partnership.id, !partnership.is_enabled);
    setProcessing(null);
    if (result.error) setError(result.error);
    else router.refresh();
  };

  const handleDelete = async (partnership: AdminProductPartnership) => {
    if (!window.confirm(`"${partnership.product?.name ?? "이 제품"}"의 제휴를 삭제할까요? 클릭 기록도 함께 삭제됩니다.`)) return;
    setProcessing(partnership.id);
    setError(null);
    const result = await deletePartnership(partnership.id);
    setProcessing(null);
    if (result.error) setError(result.error);
    else router.refresh();
  };

  return (
    <section className="space-y-6">
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950/30">{error}</p>}

      {form ? (
        <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-100 bg-white p-5 dark:border-navy-800 dark:bg-navy-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{isEditing ? "제휴 수정" : "새 제휴"}</h2>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
              제품<span className="ml-0.5 text-red-500">*</span>
            </label>
            {!isEditing && (
              <div className="flex gap-2">
                <input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void handleSearch();
                    }
                  }}
                  placeholder="제품 이름으로 검색"
                  className={inputCls}
                />
                <button type="button" onClick={handleSearch} disabled={searching || !searchQuery.trim()} className="shrink-0 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-600 disabled:opacity-50 dark:border-navy-700 dark:text-slate-300">
                  {searching ? "검색 중..." : "검색"}
                </button>
              </div>
            )}
            {searchResults && (
              <div className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100 dark:divide-navy-800 dark:border-navy-800">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-slate-400">검색 결과가 없습니다.</p>
                ) : (
                  searchResults.map((product) => (
                    <button key={product.id} type="button" onClick={() => handlePickProduct(product)} className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-navy-800">
                      {product.name}
                      {product.slug && <span className="ml-2 text-xs text-slate-400">/{product.slug}</span>}
                    </button>
                  ))
                )}
              </div>
            )}
            <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
              {productName ? <>선택됨: <strong>{productName}</strong></> : <span className="text-xs text-slate-400">제품을 검색해서 선택해주세요.</span>}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="제휴사 이름" required>
              <input value={form.partner_name} onChange={set("partner_name")} maxLength={40} required placeholder="위비즈" className={inputCls} />
            </Field>
            <Field label="추천 코드" hint="사용자에게 보여주고 가입 시 입력받는 코드 (선택)">
              <input value={form.referral_code} onChange={set("referral_code")} maxLength={40} placeholder="SIDEDOCK" className={inputCls} />
            </Field>
          </div>
          <Field label="혜택 문구" hint="최대 200자 (선택)">
            <textarea value={form.benefit_text} onChange={set("benefit_text")} maxLength={200} rows={3} placeholder="가입 시 추천 코드 입력 시 ○○ 혜택 제공" className={inputCls} />
          </Field>
          <Field label="이동 주소" hint="/go 링크 클릭 시 이동할 전체 주소 (추천 코드·UTM 파라미터 포함). 비우면 제품 URL로 이동">
            <input type="url" value={form.destination_url} onChange={set("destination_url")} maxLength={1000} placeholder="https://webiz.im/?ref=SIDEDOCK&utm_source=..." className={inputCls} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="제휴 시작 (한국시간)" required>
              <input type="datetime-local" value={form.starts_at} onChange={set("starts_at")} required className={inputCls} />
            </Field>
            <Field label="제휴 종료 (한국시간)" required hint="이 시각이 지나면 제품 상세의 제휴 혜택과 /go 추적이 자동으로 멈춥니다">
              <input type="datetime-local" value={form.ends_at} onChange={set("ends_at")} required className={inputCls} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={form.is_enabled} onChange={(event) => setForm({ ...form, is_enabled: event.target.checked })} />
            활성화
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={saving || !form.productId} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60">
              {saving ? "저장 중..." : "저장"}
            </button>
            <button type="button" onClick={closeForm} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-navy-700 dark:text-slate-300">취소</button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={openNew} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700">
          + 새 제휴
        </button>
      )}

      {partnerships.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-400 dark:border-navy-700">등록된 제휴가 없습니다.</div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-100 bg-white dark:border-navy-800 dark:bg-navy-900">
          {partnerships.map((partnership) => {
            const status = getStatus(partnership, nowMs);
            return (
              <div key={partnership.id} className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-0 dark:border-navy-800">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${status.cls}`}>{status.label}</span>
                    <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {partnership.product?.name ?? "삭제된 제품"} · {partnership.partner_name}
                      {partnership.referral_code && <span className="ml-2 font-mono text-xs text-amber-600 dark:text-amber-400">{partnership.referral_code}</span>}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatKst(partnership.starts_at)} ~ {formatKst(partnership.ends_at)} (KST) · 클릭 {partnership.clicks_total.toLocaleString()}회 (최근 30일 {partnership.clicks_30d.toLocaleString()}회)
                  </p>
                </div>
                <button type="button" onClick={() => openEdit(partnership)} className="text-xs font-semibold text-slate-600 hover:text-blue-600 dark:text-slate-300">수정</button>
                <button type="button" disabled={processing === partnership.id} onClick={() => handleToggle(partnership)} className="text-xs font-semibold text-slate-600 hover:text-blue-600 disabled:opacity-50 dark:text-slate-300">
                  {partnership.is_enabled ? "비활성화" : "활성화"}
                </button>
                <button type="button" disabled={processing === partnership.id} onClick={() => handleDelete(partnership)} className="text-xs font-semibold text-red-400 hover:text-red-600 disabled:opacity-50">삭제</button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

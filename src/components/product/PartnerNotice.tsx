import type { ProductPartnership } from "@/types";
import ReferralCodeCopy from "./ReferralCodeCopy";

export default function PartnerNotice({ partnership }: { partnership: ProductPartnership }) {
  return (
    <div className="mt-6 w-full rounded-2xl border border-amber-200 bg-amber-50/70 p-5 dark:border-amber-500/30 dark:bg-amber-500/10">
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">제휴</span>
        <p className="text-base font-bold text-slate-900 dark:text-slate-100">{partnership.partner_name} 제휴 혜택</p>
      </div>
      {partnership.benefit_text && (
        <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{partnership.benefit_text}</p>
      )}
      {partnership.referral_code && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
          <span className="font-medium">추천 코드</span>
          <code className="rounded-lg bg-white px-3 py-1 font-mono text-sm font-bold text-amber-700 dark:bg-navy-900 dark:text-amber-300">
            {partnership.referral_code}
          </code>
          <ReferralCodeCopy code={partnership.referral_code} />
        </div>
      )}
      <p className="mt-4 border-t border-amber-200/70 pt-3 text-xs leading-relaxed text-slate-500 dark:border-amber-500/20 dark:text-slate-400">
        이 링크를 통해 가입·결제가 이루어지면 Sidedock은 제휴사로부터 수수료를 받습니다.
      </p>
    </div>
  );
}

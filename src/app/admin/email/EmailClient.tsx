"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendBrevoTestEmail, setEmailDeliveryMode } from "@/lib/actions/email-delivery";

export default function EmailClient({ configured, hasOverride, overrideUntil }: {
  configured: boolean;
  hasOverride: boolean;
  overrideUntil: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const active = configured && hasOverride;
  const until = overrideUntil && new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short",
  }).format(new Date(overrideUntil));

  function changeMode(mode: "auto" | "brevo") {
    startTransition(async () => {
      const result = await setEmailDeliveryMode(mode);
      setMessage(result.error ?? "발송 모드를 변경했습니다.");
      router.refresh();
    });
  }

  function testBrevo() {
    if (!window.confirm("로그인한 관리자 계정으로 Brevo 테스트 메일을 보낼까요? 일일 발송량에 포함됩니다.")) return;
    startTransition(async () => {
      const result = await sendBrevoTestEmail();
      setMessage(result.error ?? "Brevo가 요청을 접수했습니다. 관리자 메일함에서 실제 도착 여부를 확인해주세요.");
    });
  }

  const button = "rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 disabled:opacity-40 dark:border-navy-700 dark:text-slate-100";
  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">이메일 발송</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          자동 모드에서는 Resend를 우선 사용하고, 일일·월간 한도 초과 시 Brevo로 전환합니다.
        </p>
      </div>
      <div className="space-y-3 rounded-xl border border-slate-200 p-5 dark:border-navy-800">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          현재 모드: <strong>{active ? "Brevo 임시 사용" : "자동 (Resend 우선)"}</strong>
          {active && until && <> · {until} (한국 시간) 자동 해제</>}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Brevo API 키: {configured ? "설정됨" : "미설정 (Resend만 사용)"}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={pending || !hasOverride} onClick={() => changeMode("auto")}>자동 모드</button>
          <button className={button} disabled={pending || !configured} onClick={() => changeMode("brevo")}>Brevo 임시 사용</button>
          <button className={button} disabled={pending || !configured} onClick={testBrevo}>관리자에게 Brevo 테스트</button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Brevo 임시 사용은 다음 한국 시간 오전 9시에 해제됩니다. 접수 성공은 수신함 도착을 보장하지 않습니다.
        </p>
      </div>
      {message && <p role="status" className="text-sm text-slate-700 dark:text-slate-200">{message}</p>}
    </section>
  );
}

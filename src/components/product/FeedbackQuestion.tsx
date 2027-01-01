"use client";

import { useState, useTransition } from "react";
import { updateFeedbackQuestion } from "@/lib/actions/feedback-question";
import { FEEDBACK_QUESTION_MAX_LENGTH } from "@/lib/feedback-requests";

export default function FeedbackQuestion({
  productId,
  initialQuestion,
  isOwner,
}: {
  productId: string;
  initialQuestion: string | null;
  isOwner: boolean;
}) {
  const [question, setQuestion] = useState(initialQuestion);
  const [draft, setDraft] = useState(initialQuestion ?? "");
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!question && !isOwner) return null;

  const showForm = isOwner && (isEditing || !question);

  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateFeedbackQuestion(productId, draft);
      if (result.error) {
        setError(result.error);
        return;
      }
      setQuestion(result.question ?? null);
      setDraft(result.question ?? "");
      setIsEditing(false);
    });
  };

  return (
    <div className="mb-5 rounded-2xl border border-cyan-100 bg-cyan-50 p-4 text-left dark:border-cyan-500/20 dark:bg-cyan-500/10">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-cyan-700 dark:text-cyan-300">
          {isOwner ? "🙋 방문자에게 묻고 싶은 것 1가지" : "🙋 메이커가 궁금해해요"}
        </p>
        {isOwner && !showForm && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="text-xs font-semibold text-slate-500 hover:text-blue-600 dark:text-slate-400"
          >
            수정
          </button>
        )}
      </div>

      {showForm ? (
        <form onSubmit={save}>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={FEEDBACK_QUESTION_MAX_LENGTH}
            rows={2}
            aria-label="방문자에게 묻고 싶은 질문"
            placeholder="예: 가입하고 첫 화면에서 무엇을 해야 할지 바로 이해되셨나요?"
            className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100 dark:placeholder-slate-500"
          />
          {error && <p role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">
              {draft.length}/{FEEDBACK_QUESTION_MAX_LENGTH}
            </span>
            <div className="flex gap-2">
              {question && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setDraft(question);
                    setError(null);
                    setIsEditing(false);
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400"
                >
                  취소
                </button>
              )}
              <button
                type="submit"
                disabled={isPending || (!question && !draft.trim())}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                {isPending ? "저장 중…" : "질문 저장"}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <p className="whitespace-pre-wrap break-words text-sm font-medium text-slate-800 dark:text-slate-100">
          {question}
        </p>
      )}
    </div>
  );
}

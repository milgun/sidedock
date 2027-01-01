"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { updateFeedbackQuestion } from "@/lib/actions/feedback-question";
import {
  FEEDBACK_MIN_LENGTH,
  FEEDBACK_QUESTION_MAX_LENGTH,
  FEEDBACK_WINDOW_DAYS,
  type ListingStatus,
} from "@/lib/feedback-requests";

function ListingNotice({ remainingFeedback, isPublished, newerProductName }: ListingStatus) {
  const isMissingCondition = remainingFeedback > 0 || !isPublished;

  return (
    <div
      role="status"
      className="mt-3 rounded-xl bg-white px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-navy-800 dark:text-slate-300"
    >
      <p className="font-bold text-slate-800 dark:text-slate-100">
        {isMissingCondition
          ? "질문을 저장했어요. 아직 피드백 요청 목록에는 올라가지 않았어요."
          : newerProductName
            ? "질문을 저장했어요."
            : "✅ 저장했어요. 피드백 요청 목록에 올라갔어요."}
      </p>
      {isMissingCondition && (
        <ul className="mt-1">
          {remainingFeedback > 0 && (
            <li>
              ⬜ 최근 {FEEDBACK_WINDOW_DAYS}일 기준, 다른 제품 <strong>{remainingFeedback}곳</strong>에{" "}
              {FEEDBACK_MIN_LENGTH}자 이상 댓글이나 리뷰를 더 남겨주세요.
            </li>
          )}
          {!isPublished && <li>⬜ 제품이 검토를 거쳐 게시되어야 해요.</li>}
        </ul>
      )}
      {newerProductName && (
        <p className="mt-1">
          목록에는 메이커당 1개만 올라가며, 더 최근에 출시한 ‘{newerProductName}’이(가) 우선 표시돼요.
        </p>
      )}
      <Link
        href={remainingFeedback > 0 ? "/launches" : "/feedback"}
        className="mt-1 inline-block font-semibold text-blue-600 hover:underline dark:text-blue-400"
      >
        {remainingFeedback > 0 ? "제품 둘러보기 →" : "피드백 요청 목록 보기 →"}
      </Link>
    </div>
  );
}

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
  const [listing, setListing] = useState<ListingStatus | null>(null);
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
      setListing(result.listing ?? null);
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

      {listing && !showForm && <ListingNotice {...listing} />}
    </div>
  );
}

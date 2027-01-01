import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getFeedbackRequestList } from "@/lib/public-data";
import { createClient, getUser } from "@/lib/supabase/server";
import {
  countQualifyingFeedback,
  getRecentFeedback,
  FEEDBACK_MIN_LENGTH,
  FEEDBACK_REQUIRED_COUNT,
  FEEDBACK_WINDOW_DAYS,
} from "@/lib/feedback-requests";

const DESCRIPTION = "메이커들이 의견을 기다리는 사이드 프로젝트입니다. 써보고 메이커의 질문에 답해 주세요.";

export const metadata: Metadata = {
  title: "피드백 요청",
  description: DESCRIPTION,
  alternates: { canonical: "/feedback" },
};

async function getMyProgress(userId: string) {
  const supabase = await createClient();
  const [events, { data: products, error }] = await Promise.all([
    getRecentFeedback(supabase, userId),
    supabase
      .from("products")
      .select("id, slug, name, feedback_question")
      .eq("maker_id", userId)
      .eq("source", "launch")
      .eq("status", "published")
      .order("launched_at", { ascending: false }),
  ]);
  if (error) throw new Error(`Failed to load my products: ${error.message}`);

  return {
    count: countQualifyingFeedback(events).get(userId) ?? 0,
    products: products ?? [],
  };
}

function ProgressCard({ count, products }: Awaited<ReturnType<typeof getMyProgress>>) {
  const hasFeedback = count >= FEEDBACK_REQUIRED_COUNT;
  const hasQuestion = products.some((p) => p.feedback_question);

  return (
    <section className="mb-8 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-navy-800 dark:bg-navy-900">
      <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">
        {hasFeedback && hasQuestion ? "✅ 내 제품이 목록에 올라가 있어요" : "내 제품 올리기"}
      </h2>
      <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
        <li>
          {hasFeedback ? "✅" : "⬜"} 다른 제품에 피드백 남기기{" "}
          <span className="font-mono font-bold">
            {Math.min(count, FEEDBACK_REQUIRED_COUNT)}/{FEEDBACK_REQUIRED_COUNT}
          </span>
          {!hasFeedback && (
            <Link href="/launches" className="ml-2 font-semibold text-blue-600 hover:underline dark:text-blue-400">
              제품 둘러보기 →
            </Link>
          )}
        </li>
        <li>
          {hasQuestion ? "✅" : "⬜"} 내 제품에 궁금한 점 적기
          {!hasQuestion && (
            <div className="mt-2 flex flex-wrap gap-2 pl-6">
              {products.slice(0, 3).map((p) => (
                <Link
                  key={p.id}
                  href={`/products/${p.slug}#feedback`}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 dark:border-navy-700 dark:text-slate-200"
                >
                  {p.name}에 적기 →
                </Link>
              ))}
              {products.length === 0 && (
                <Link href="/submit" className="font-semibold text-blue-600 hover:underline dark:text-blue-400">
                  게시된 런칭 제품이 필요해요. 제품 등록 →
                </Link>
              )}
            </div>
          )}
        </li>
      </ul>
    </section>
  );
}

export default async function FeedbackPage() {
  const user = await getUser();
  const [requests, progress] = await Promise.all([
    getFeedbackRequestList(),
    user ? getMyProgress(user.id) : null,
  ]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">🙋 피드백 요청</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{DESCRIPTION}</p>
      <p className="mb-6 mt-1 text-xs leading-relaxed text-slate-400">
        최근 {FEEDBACK_WINDOW_DAYS}일 안에 다른 제품 {FEEDBACK_REQUIRED_COUNT}곳에 {FEEDBACK_MIN_LENGTH}자 이상의
        댓글이나 리뷰를 남기고, 내 제품에 질문을 적으면 올라옵니다. 의견이 적은 제품부터 보여드려요.
      </p>

      {progress ? (
        <ProgressCard {...progress} />
      ) : (
        <p className="mb-8 rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-navy-700 dark:text-slate-400">
          <Link href="/login" className="font-semibold text-blue-600 hover:underline dark:text-blue-400">
            로그인
          </Link>
          하면 내 제품을 올리기까지 남은 단계를 볼 수 있어요.
        </p>
      )}

      {requests.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-400">
          <p>아직 올라온 요청이 없어요. 첫 번째 주인공이 되어 보세요.</p>
          <Link href="/launches" className="mt-3 inline-block font-semibold text-blue-600 hover:underline dark:text-blue-400">
            새로 출시된 제품 둘러보기 →
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {requests.map((product) => (
            <li key={product.id}>
              <Link
                href={`/products/${product.slug}#feedback`}
                className="flex gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-blue-200 hover:shadow-md dark:border-navy-800 dark:bg-navy-900"
              >
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100 text-lg font-black text-slate-400 dark:bg-navy-800">
                  {product.thumbnail_url ? (
                    <Image
                      src={product.thumbnail_url}
                      alt=""
                      width={48}
                      height={48}
                      className="h-full w-full object-cover"
                      unoptimized
                    />
                  ) : (
                    product.name[0]?.toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900 dark:text-slate-100">{product.name}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{product.tagline}</p>
                  <p className="mt-2 break-words rounded-xl bg-cyan-50 px-3 py-2 text-sm text-slate-800 dark:bg-cyan-500/10 dark:text-slate-100">
                    “{product.feedback_question}”
                  </p>
                  <div className="mt-2 flex justify-between gap-2 text-xs">
                    <span className="text-slate-400">
                      {product.feedback_count === 0 ? "첫 의견을 기다려요" : `받은 의견 ${product.feedback_count}개`}
                    </span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">써보고 답하기 →</span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

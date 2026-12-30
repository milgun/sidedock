import { createClient, getUser } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";
import type { ProductWithMaker } from "@/types";
import ExpandableProductList from "@/components/home/ExpandableProductList";
import WelcomeBanner from "@/components/home/WelcomeBanner";
import PromotionBanner from "@/components/home/PromotionBanner";
import { pickActivePromotion } from "@/lib/promotions";
import DevlogHomeList from "@/components/home/DevlogHomeList";
import type { DevlogPostWithAuthor } from "@/types";
import { CATEGORY_COLORS, CATEGORY_LABELS, PartnerBadge } from "@/components/product/ProductCard";
import { getHomeData, getActivePartneredProductIds } from "@/lib/public-data";
import { getDiscoveryIntro } from "@/lib/discovery-copy";
import type { Metadata } from "next";

// layout에 두면 모든 하위 페이지가 상속받으므로 홈에서만 지정한다.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const user = await getUser();

  const [home, { data: upvotes }, partnerIds] = await Promise.all([
    getHomeData(),
    user
      ? (await createClient()).from("upvotes").select("product_id").eq("user_id", user.id)
      : Promise.resolve({ data: [] as { product_id: string }[] }),
    getActivePartneredProductIds(),
  ]);
  const {
    curated: rawCurated,
    newLaunches: rawNew,
    devlogs: rawDevlogs,
    homeDevlogs: rawHomeDevlogs,
    hot: rawHot,
    discovery: rawDiscovery,
    discoveryCopy,
    promotions: rawPromotions,
  } = home;

  // 캐시된 목록에서 지금 노출 중인 홍보만 고른다. 없으면 기본 환영 배너를 보여준다.
  const activePromotion = pickActivePromotion(rawPromotions ?? []);

  const upvotedIds = new Set<string>(
    (upvotes ?? []).map((u: { product_id: string }) => u.product_id),
  );

  const partnerSet = new Set<string>(partnerIds);
  type RawProduct = Record<string, unknown>;
  const enrich = (p: RawProduct): ProductWithMaker =>
    ({
      ...p,
      has_upvoted: upvotedIds.has(p.id as string),
      is_partner: partnerSet.has(p.id as string),
    }) as unknown as ProductWithMaker;

  const curatedProducts = (rawCurated ?? []).map(enrich);
  const newLaunches = (rawNew ?? []).map(enrich);
  const devlogs = (rawDevlogs ?? []) as unknown as DevlogPostWithAuthor[];
  const homeDevlogs = (rawHomeDevlogs ?? []) as unknown as DevlogPostWithAuthor[];
  const sidebarDevlogs = homeDevlogs.length > 0 ? homeDevlogs : devlogs.slice(0, 3);
  const hotLaunches = (rawHot ?? []).map(enrich);
  const discovery = rawDiscovery ? enrich(rawDiscovery as RawProduct) : null;
  const userId = user?.id ?? null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 min-[1400px]:max-w-[88rem]">
      <div className="grid grid-cols-1 min-[1400px]:grid-cols-[20rem_minmax(0,46rem)_20rem] min-[1400px]:items-start">
        <div className="order-1 mx-auto w-full max-w-[46rem] min-[1400px]:col-start-2">
          {activePromotion ? <PromotionBanner promotion={activePromotion} /> : <WelcomeBanner />}
        </div>

        {discovery && (
          <div className="order-2 mt-6 rounded-2xl border border-slate-200 p-4 dark:border-navy-800 dark:bg-navy-900 lg:hidden">
            <TodayDiscovery product={discovery} curiosityText={discoveryCopy} />
          </div>
        )}

        <main className="order-3 min-w-0 min-[1400px]:order-none min-[1400px]:col-start-2 min-[1400px]:row-start-2">
          {/* ── Section A: 신규 런치 ── */}
          <section className="mt-14 lg:mt-0">
            <SectionHeader
              icon="🚀"
              title="신규 런치"
              desc="메이커들이 새롭게 출시하거나 업데이트한 제품들"
              href="/launches?period=week&sort=latest"
              linkText="런치 전체 보기"
            />
            {newLaunches.length > 0 ? (
              <ExpandableProductList
                products={newLaunches}
                initialCount={12}
                pageSize={6}
                userId={userId}
                context="launch-feed"
                variant="grid"
              />
            ) : (
              <EmptyState
                icon="🚀"
                message="아직 런치된 제품이 없습니다."
                href="/submit"
                linkText="첫 번째로 런치하기 →"
              />
            )}
          </section>

          {/* ── Section B: Dev Log ── */}
          <section className="mt-14">
            <SectionHeader
              icon="📝"
              title="Dev Log"
              desc="메이커와 개발자들의 빌드 기록"
              href="/devlog"
              linkText="Dev Log 전체 보기"
            />
            {devlogs.length > 0 ? (
              <DevlogHomeList posts={devlogs} />
            ) : (
              <EmptyState icon="📝" message="아직 작성된 Dev Log가 없습니다." href="/devlog/new" linkText="첫 번째 기록 남기기 →" />
            )}
          </section>

          {/* ── Section C: 인기 런치 ── */}
          <section className="mt-14">
            <SectionHeader
              icon="🔥"
              title="이번 주 인기 런치"
              desc="최근 7일간 Boost · 댓글 · 리뷰 합계순 (버튼 숫자는 누적)"
              href="/launches?period=all"
              linkText="역대 인기 보기"
            />
            {hotLaunches.length > 0 ? (
              <ExpandableProductList
                products={hotLaunches}
                initialCount={5}
                pageSize={10}
                userId={userId}
                context="hot"
              />
            ) : (
              <EmptyState
                icon="🔥"
                message="최근 7일간 활동이 있는 런치가 없습니다."
                href="/submit"
                linkText="런치에 참여하기 →"
              />
            )}
          </section>

          {/* ── Section D: 에디터 큐레이션 ── */}
          <section className="mt-14 pb-16">
            <SectionHeader
              icon="📌"
              title="에디터 큐레이션"
              desc="Sidedock 팀이 직접 고른 유용한 도구들"
              href="/hot"
              linkText="큐레이션 전체 보기"
            />
            {curatedProducts.length > 0 ? (
              <ExpandableProductList products={curatedProducts} initialCount={5} pageSize={10} userId={userId} context="launch-rank" />
            ) : (
              <EmptyState icon="📌" message="아직 큐레이션 제품이 없습니다." href="/submit" linkText="첫 번째 제품 제안하기 →" />
            )}
          </section>
        </main>

        {(discovery || sidebarDevlogs.length > 0) && (
          <aside className="order-2 mb-10 hidden lg:block min-[1400px]:order-none min-[1400px]:col-start-3 min-[1400px]:row-span-2 min-[1400px]:row-start-1 min-[1400px]:mb-0 min-[1400px]:sticky min-[1400px]:top-20">
            <div className="border-y border-slate-200 py-5 dark:border-navy-800 min-[1400px]:border-y-0 min-[1400px]:py-1 min-[1400px]:pl-7">
              {discovery && <TodayDiscovery product={discovery} curiosityText={discoveryCopy} />}
              {sidebarDevlogs.length > 0 && <RecentDevlogs posts={sidebarDevlogs} />}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

function TodayDiscovery({ product, curiosityText }: { product: ProductWithMaker; curiosityText: string | null }) {
  const categories = product.categories?.length ? product.categories : [product.category];
  const makerName = product.maker?.display_name ?? product.maker?.username ?? "Sidedock";

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-blue-600 dark:text-blue-400">TODAY&apos;S DISCOVERY</p>
          <h2 className="mt-1 text-base font-black text-slate-900 dark:text-slate-100">오늘의 발견</h2>
        </div>
        <span className="text-lg" aria-hidden="true">✦</span>
      </div>

      <Link href={`/products/${product.slug}`} className="group block">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 ring-1 ring-black/5 dark:bg-navy-800 dark:ring-0">
            {product.thumbnail_url ? (
              <Image src={product.thumbnail_url} alt={product.name} width={48} height={48} className="h-full w-full object-cover" unoptimized />
            ) : (
              <span className="text-xl font-black text-slate-400">{product.name[0]?.toUpperCase()}</span>
            )}
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-bold text-slate-900 transition group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
              {product.name}
              {product.is_partner && <PartnerBadge />}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-sm leading-5 text-slate-500 dark:text-slate-400">{product.tagline}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {categories.slice(0, 2).map((category) => (
            <span key={category} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${CATEGORY_COLORS[category] ?? CATEGORY_COLORS.other}`}>
              {CATEGORY_LABELS[category] ?? category}
            </span>
          ))}
        </div>

        <p className="mt-4 whitespace-pre-line break-words border-l-2 border-blue-500 pl-3 text-sm leading-5 text-slate-600 dark:text-slate-300">
          {getDiscoveryIntro(curiosityText, makerName)}
        </p>
        <span className="mt-4 inline-flex text-sm font-semibold text-blue-600 transition group-hover:text-blue-700 dark:text-blue-400">
          제품 자세히 보기 →
        </span>
      </Link>
      {product.is_partner && (
        <p className="mt-3 text-[11px] leading-4 text-slate-400 dark:text-slate-500">
          이 링크를 통해 가입·결제가 이루어지면 Sidedock은 제휴사로부터 수수료를 받습니다.
        </p>
      )}
    </section>
  );
}

function RecentDevlogs({ posts }: { posts: DevlogPostWithAuthor[] }) {
  return (
    <section className="mt-8 border-t border-slate-200 pt-6 dark:border-navy-800">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-wide text-emerald-600 dark:text-emerald-400">RECENT BUILD NOTES</p>
          <h2 className="mt-1 text-base font-black text-slate-900 dark:text-slate-100">Dev Log</h2>
        </div>
        <Link href="/devlog" className="text-xs font-semibold text-slate-400 transition hover:text-emerald-600 dark:hover:text-emerald-400">
          모두 보기 →
        </Link>
      </div>

      <div className="border-l border-slate-200 dark:border-navy-700">
        {posts.map((post, index) => {
          const authorName = post.author?.display_name ?? post.author?.username ?? "메이커";
          return (
            <Link
              key={post.id}
              href={`/devlog/${post.slug ?? post.id}`}
              className="group relative block py-3 pl-4 first:pt-0 last:pb-0"
            >
              <span className="absolute -left-[5px] top-4 h-2 w-2 rounded-full border-2 border-white bg-emerald-500 dark:border-navy-900 group-first:top-1" />
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                <span className="font-mono text-emerald-600 dark:text-emerald-400">{String(index + 1).padStart(2, "0")}</span>
                <span className="truncate">{authorName}</span>
              </div>
              <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-5 text-slate-700 transition group-hover:text-emerald-600 dark:text-slate-200 dark:group-hover:text-emerald-400">
                {post.title}
              </h3>
              <p className="mt-1 text-xs text-slate-400">{devlogTimeAgo(post.created_at)} · 관심 ♥ {post.like_count}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function devlogTimeAgo(dateStr: string): string {
  const elapsedMinutes = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (elapsedMinutes < 60) return `${Math.max(1, elapsedMinutes)}분 전`;
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${elapsedHours}시간 전`;
  const elapsedDays = Math.floor(elapsedHours / 24);
  return `${elapsedDays}일 전`;
}

function SectionHeader({
  icon,
  title,
  desc,
  href,
  linkText,
}: {
  icon: string;
  title: string;
  desc: string;
  href: string;
  linkText: string;
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-black text-slate-900 dark:text-slate-100">
          <span>{icon}</span>
          <span>{title}</span>
        </h2>
        <p className="mt-0.5 text-sm text-slate-400">{desc}</p>
      </div>
      <Link
        href={href}
        className="mt-1 flex-shrink-0 text-xs text-slate-400 transition hover:text-blue-600"
      >
        {linkText} →
      </Link>
    </div>
  );
}

function EmptyState({
  icon,
  message,
  href,
  linkText,
}: {
  icon: string;
  message: string;
  href: string;
  linkText: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center dark:border-navy-700">
      <p className="text-2xl">{icon}</p>
      <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">{message}</p>
      <Link
        href={href}
        className="mt-2 inline-block font-mono text-xs text-slate-400 underline hover:text-blue-600"
      >
        {linkText}
      </Link>
    </div>
  );
}
export const BADGES = {
  first_review: { label: "Hello, World 리뷰어", icon: "⭐", description: "첫 리뷰를 남겼어요.", criteria: "리뷰 1개 작성" },
  review_5: { label: "코드 리뷰 중독자", icon: "🔍", description: "리뷰를 5개 남겼어요.", criteria: "리뷰 5개 작성" },
  review_10: { label: "PR 승인권자", icon: "✅", description: "리뷰를 10개 남겼어요.", criteria: "리뷰 10개 작성" },
  first_comment: { label: "Hello, World 댓글러", icon: "💬", description: "첫 댓글을 남겼어요.", criteria: "댓글 1개 작성 (Dev Log 댓글 포함)" },
  comment_10: { label: "스레드 장인", icon: "🧵", description: "댓글을 10개 남겼어요.", criteria: "댓글 10개 작성 (Dev Log 댓글 포함)" },
  comment_50: { label: "댓글창 상주자", icon: "🛰️", description: "댓글을 50개 남겼어요.", criteria: "댓글 50개 작성 (Dev Log 댓글 포함)" },
  first_devlog: { label: "Hello, World 블로거", icon: "📝", description: "첫 Dev Log를 작성했어요.", criteria: "Dev Log 1개 작성" },
  devlog_5: { label: "기술 블로그 입문", icon: "📚", description: "Dev Log를 5개 작성했어요.", criteria: "Dev Log 5개 작성" },
  devlog_10: { label: "기술 블로그 장인", icon: "🏗️", description: "Dev Log를 10개 작성했어요.", criteria: "Dev Log 10개 작성" },
  devlog_streak_4w: { label: "커밋 잔디 키우기", icon: "🔥", description: "4주 연속 Dev Log를 작성했어요.", criteria: "4주 연속 매주 Dev Log 1개 이상 작성" },
  participant_1: { label: "야근 시작", icon: "🌙", description: "야근을 시작했어요.", criteria: "댓글 10개, Dev Log 5개, 리뷰 5개 중 하나 달성" },
  participant_king: { label: "야근의 왕", icon: "🤴", description: "야근의 왕에 올랐어요.", criteria: "댓글 25개, Dev Log 10개, 리뷰 10개 중 하나 달성" },
  participant_emperor: { label: "야근의 황제", icon: "🏯", description: "야근의 황제에 올랐어요.", criteria: "댓글 50개, Dev Log 20개, 리뷰 20개 중 하나 달성" },
  participant_god: { label: "야근의 신", icon: "👑", description: "야근의 신에 올랐어요.", criteria: "댓글 100개, Dev Log 50개, 리뷰 50개 중 하나 달성" },
  discovery_pick: { label: "오늘의 발견", icon: "🏆", description: "제품이 오늘의 발견으로 선정됐어요.", criteria: "등록한 제품이 오늘의 발견으로 선정되면 자동 지급" },
  contributor: { label: "커뮤니티 기여자", icon: "🌱", description: "커뮤니티 기여를 인정받았어요.", criteria: "운영팀이 커뮤니티 기여를 인정할 때 지급" },
} as const;

export type BadgeKey = keyof typeof BADGES;

/** 관리자가 직접 부여할 수 있는 뱃지 (DB의 admin_grant_badge와 동일해야 함) */
export const MANUAL_BADGE_KEYS: BadgeKey[] = ["discovery_pick", "contributor"];

export function getBadge(key: string | undefined): (typeof BADGES)[BadgeKey] | undefined {
  if (!key || !Object.prototype.hasOwnProperty.call(BADGES, key)) return undefined;
  return BADGES[key as BadgeKey];
}

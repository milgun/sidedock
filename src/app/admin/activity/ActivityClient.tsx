"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { grantBadge } from "@/lib/actions/badge";
import { BADGES, MANUAL_BADGE_KEYS, type BadgeKey } from "@/lib/badges";

export type ActivityRow = {
  userId: string;
  username: string | null;
  displayName: string | null;
  totalPoints: number;
  points30d: number;
  reviews30d: number;
  comments30d: number;
  devlogPosts30d: number;
  devlogComments30d: number;
  badgeKeys: string[];
};

export default function ActivityClient({ rows }: { rows: ActivityRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">아직 활동 기록이 없습니다.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-navy-800 dark:text-slate-400">
          <tr>
            <th className="py-2 pr-3">사용자</th>
            <th className="py-2 pr-3">30일 점수</th>
            <th className="py-2 pr-3">누적</th>
            <th className="py-2 pr-3">30일 활동 (리뷰/댓글/Dev Log/Dev Log 댓글)</th>
            <th className="py-2">뱃지</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <ActivityRowItem key={row.userId} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ActivityRowItem({ row }: { row: ActivityRow }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<BadgeKey>(MANUAL_BADGE_KEYS[0]);

  const handleGrant = () => {
    setError(null);
    startTransition(async () => {
      const result = await grantBadge(row.userId, selected);
      if (result.error) setError(result.error);
    });
  };

  return (
    <tr className="border-b border-slate-100 align-top dark:border-navy-900">
      <td className="py-3 pr-3">
        {row.username ? (
          <Link href={`/profile/${encodeURIComponent(row.username)}`} className="font-semibold text-blue-600 hover:underline">
            {row.displayName ?? row.username}
          </Link>
        ) : (
          <span className="text-slate-400">알 수 없음</span>
        )}
        {row.username && <p className="text-xs text-slate-400">@{row.username}</p>}
      </td>
      <td className="py-3 pr-3 font-bold text-slate-900 dark:text-slate-100">{row.points30d}</td>
      <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">{row.totalPoints}</td>
      <td className="py-3 pr-3 text-xs text-slate-600 dark:text-slate-300">
        {row.reviews30d} / {row.comments30d} / {row.devlogPosts30d} / {row.devlogComments30d}
      </td>
      <td className="py-3">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {row.badgeKeys.length > 0
            ? row.badgeKeys.map((k) => BADGES[k as BadgeKey]?.label ?? k).join(", ")
            : "없음"}
        </p>
        <div className="mt-2 flex items-center gap-1">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value as BadgeKey)}
            className="rounded border border-slate-200 bg-white px-1 py-0.5 text-xs dark:border-navy-800 dark:bg-navy-900"
            aria-label="부여할 뱃지"
          >
            {MANUAL_BADGE_KEYS.map((k) => (
              <option key={k} value={k}>
                {BADGES[k].label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleGrant}
            disabled={pending}
            className="rounded bg-navy-900 px-2 py-0.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-blue-600"
          >
            부여
          </button>
        </div>
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </td>
    </tr>
  );
}

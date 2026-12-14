"use client";

import { useEffect, useRef, useState } from "react";
import { BADGES, getBadge, type BadgeKey } from "@/lib/badges";

const ALL_BADGE_KEYS = Object.keys(BADGES) as BadgeKey[];

export default function ProfileBadges({ badgeKeys }: { badgeKeys: string[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const badges = badgeKeys.map((key) => getBadge(key)).filter((b) => b !== undefined);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (badges.length === 0) return null;

  const earned = new Set(badgeKeys);

  return (
    <div ref={wrapRef} className="relative mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mx-auto flex items-center gap-1 text-xs font-semibold tracking-wide text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 sm:mx-0"
      >
        🏅 훈장함
        <span aria-hidden="true" className="text-[10px]">▾</span>
      </button>

      <ul className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start" aria-label="훈장함">
        {badges.map((badge) => (
          <li
            key={badge.label}
            title={badge.description}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-navy-800 dark:bg-navy-900 dark:text-slate-200"
          >
            <span aria-hidden="true">{badge.icon}</span>
            {badge.label}
          </li>
        ))}
      </ul>

      {open && (
        <div
          role="dialog"
          aria-label="훈장함 안내"
          className="absolute left-0 top-full z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 text-left shadow-lg dark:border-navy-800 dark:bg-navy-900"
        >
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">🎖️ 훈장함 안내</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            꾸준히 기록하고 나누다 보면 하나씩 모이는 훈장이에요.
          </p>
          <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
            {ALL_BADGE_KEYS.map((key) => {
              const badge = BADGES[key];
              const has = earned.has(key);
              return (
                <li key={key} className={`flex items-start gap-2 ${has ? "" : "opacity-50"}`}>
                  <span aria-hidden="true" className="mt-0.5">{badge.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {badge.label}
                      {has && <span className="ml-1 text-emerald-600 dark:text-emerald-400">획득</span>}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{badge.criteria}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

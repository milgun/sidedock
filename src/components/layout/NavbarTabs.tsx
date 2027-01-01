"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { label: "🚀 Launches",     href: "/launches" },
  { label: "📝 Dev Log",      href: "/devlog" },
  { label: "🙋 피드백",        href: "/feedback" },
  { label: "🔥 Hot Products", href: "/hot" },
  { label: "❓ Why Sidedock", href: "/about" },
];

export default function NavbarTabs() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    return pathname.startsWith(href);
  };

  return (
    <nav className="hidden lg:flex items-center xl:gap-1">
      {TABS.map(({ label, href }) => (
        <Link
          key={href}
          href={href}
          className={`whitespace-nowrap rounded-full px-2 py-1.5 text-sm font-medium transition xl:px-4 ${
            isActive(href)
              ? "bg-navy-900 text-white dark:bg-navy-700"
              : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-slate-100"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
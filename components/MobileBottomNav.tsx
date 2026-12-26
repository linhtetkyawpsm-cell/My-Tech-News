"use client";

import { Bookmark, Lightbulb, Newspaper, PlaySquare, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MobileBottomNav() {
  const pathname = usePathname();

  const items = [
    { href: "/", label: "Feed", icon: Newspaper, active: pathname === "/" || pathname.startsWith("/article/") },
    { href: "/daily", label: "Daily", icon: Lightbulb, active: pathname === "/daily" },
    { href: "/videos", label: "Videos", icon: PlaySquare, active: pathname === "/videos" },
    { href: "/saved", label: "Saved", icon: Bookmark, active: pathname === "/saved" },
    { href: "/settings", label: "Settings", icon: Settings, active: pathname === "/settings" },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800/80 bg-zinc-950/90 backdrop-blur-xl sm:hidden"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto grid max-w-md grid-cols-5 gap-0.5 px-1.5 pt-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors active:scale-95 ${
                item.active
                  ? "bg-lime-300/12 text-lime-300"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Icon aria-hidden="true" size={19} strokeWidth={item.active ? 2.25 : 1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

"use client";

import { Bookmark, Lightbulb, Newspaper, PlaySquare, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

function BrandLogoMark() {
  return (
    <span className="relative grid size-9 place-items-center overflow-hidden rounded-xl border border-lime-300/35 bg-gradient-to-br from-zinc-900 via-zinc-950 to-lime-950/60 shadow-[0_0_20px_rgba(190,242,100,0.16)]">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className="size-5 text-lime-300"
        fill="none"
      >
        <path
          d="M17.5 4.5L7.5 17.5H15L13.5 27.5L24.5 14H16.8L17.5 4.5Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export default function NavHeader() {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Feed", icon: Newspaper, active: pathname === "/" },
    { href: "/daily", label: "Daily Tips", icon: Lightbulb, active: pathname === "/daily" },
    { href: "/videos", label: "Videos", icon: PlaySquare, active: pathname === "/videos" },
    { href: "/saved", label: "Saved", icon: Bookmark, active: pathname === "/saved" },
    { href: "/settings", label: "Settings", icon: Settings, active: pathname === "/settings" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-8">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 font-semibold tracking-tight text-zinc-50"
        >
          <BrandLogoMark />
          <div className="flex flex-col leading-none">
            <span className="text-[15px] font-bold tracking-tight sm:text-base">
              Tech News
            </span>
            <span className="mt-0.5 text-[10px] font-medium tracking-wider text-lime-300/80 uppercase">
              AI · Tech · Devices
            </span>
          </div>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
                  item.active
                    ? "bg-lime-300/15 text-lime-300 ring-1 ring-lime-300/25"
                    : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100"
                }`}
              >
                <Icon aria-hidden="true" size={16} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center sm:hidden">
          <span className="rounded-full border border-lime-300/25 bg-lime-300/10 px-2.5 py-1 text-[11px] font-semibold text-lime-300">
            MM / EN
          </span>
        </div>
      </div>
    </header>
  );
}

"use client";

import { Bookmark, Newspaper, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavHeader() {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Feed", icon: Newspaper, active: pathname === "/" },
    { href: "/saved", label: "Saved", icon: Bookmark, active: pathname === "/saved" },
    { href: "/settings", label: "Settings", icon: Settings, active: pathname === "/settings" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-zinc-100"
        >
          <span className="grid size-8 place-items-center rounded-lg border border-lime-300/25 bg-lime-300/10 text-lime-300 sm:size-9">
            <Newspaper aria-hidden="true" size={18} />
          </span>
          <span className="text-sm sm:text-base">Tech News</span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  item.active
                    ? "bg-zinc-800 text-lime-300"
                    : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100"
                }`}
              >
                <Icon aria-hidden="true" size={16} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

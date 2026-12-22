"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import LogoutButton from "@/components/layout/LogoutButton";
import PushNotificationToggle from "@/components/notifications/PushNotificationToggle";

export type NavItem = {
  label: string;
  href: string;
};

export type SidebarNavProps = {
  items: NavItem[];
  unreadNotifications?: number;
  alertCounts?: Record<string, number | undefined>;
  /** Calendar entries today (green) and tomorrow (gray), beside Calendar. */
  calendarCounts?: { today: number; tomorrow: number };
  /**
   * "sidebar" for the desktop sidebar; "drawer" for the phone menu, a plain
   * column with larger rows to tap.
   */
  variant?: "sidebar" | "drawer";
};

/**
 * A small spinner beside a menu item while the page it opens is loading.
 * Pages have no loading.tsx skeleton -- in this Next.js version a page with
 * one could not update in place (page 2, filters, the refresh after a save),
 * which also left "Log time to complete" on "Saving..." for good -- so this
 * is the sign that a click was taken.
 */
function PendingMark() {
  const { pending } = useLinkStatus();

  if (!pending) {
    return null;
  }

  return (
    <>
      <span
        aria-hidden="true"
        className="ml-2 inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent align-[-2px] opacity-70"
      />
      <span className="sr-only"> (loading)</span>
    </>
  );
}

// Each page mounts its own sidebar. Retain only the two scroll offsets in
// this tab, so clicking a link doesn't move the surrounding menu items.
const menuScroll = { sidebar: 0, drawer: 0 };

export default function SidebarNav({
  items,
  unreadNotifications = 0,
  alertCounts = {},
  calendarCounts,
  variant = "sidebar",
}: SidebarNavProps) {
  const pathname = usePathname();
  const drawer = variant === "drawer";
  const navRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    function showSelection() {
      if (!nav?.clientHeight) return;
      nav.scrollTop = menuScroll[variant];
      const link = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!link) return;

      const top = link.offsetTop - nav.scrollTop;
      if (top < 0 || top + link.offsetHeight > nav.clientHeight) {
        // Move only this menu. The page keeps its normal navigation scroll.
        nav.scrollTop = link.offsetTop - (nav.clientHeight - link.offsetHeight) / 2;
      }
    }

    showSelection();
    // The drawer has no height until its dialog opens. Also handle zoom
    // and a window shrinking while a lower menu item is selected.
    const observer = new ResizeObserver(showSelection);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [pathname, variant]);

  return (
    <nav
      ref={navRef}
      onScroll={(event) => {
        menuScroll[variant] = event.currentTarget.scrollTop;
      }}
      className={`relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-width:thin] ${
        drawer ? "gap-1 p-3" : "gap-2 px-6 pb-6"
      }`}
    >
      {items.map((item) => {
        const section = item.href === "/feedback/submissions" ? "/feedback" : item.href;
        const isActive = pathname === section || pathname.startsWith(`${section}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            // Every page here is rendered per request, and with no loading
            // skeleton there is nothing worth fetching ahead of a click: the
            // default prefetch cost the server a request per link in view.
            prefetch={false}
            aria-current={isActive ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-3 text-sm font-medium transition duration-200 ${
              drawer ? "flex items-center py-2.5" : "py-2"
            } ${
              isActive
                ? "bg-[#6B1BBD] text-white shadow-sm"
                : "text-[#4B5563] hover:bg-[#F3E8FF] hover:text-[#770FC2]"
            }`}
          >
            <span className={drawer ? "min-w-0 flex-1 truncate" : undefined}>
              {item.label}
            </span>
            <PendingMark />
            {alertCounts[item.href] ? (
              <span className="ml-2 rounded-full bg-[#F3E8FF] px-2 py-0.5 text-xs text-[#770FC2]">
                {alertCounts[item.href]}
              </span>
            ) : null}
            {/* Each shows only when it has something: green is today, gray
                tomorrow. */}
            {item.href === "/calendar" &&
            calendarCounts &&
            (calendarCounts.today > 0 || calendarCounts.tomorrow > 0) ? (
              <span className="ml-2 inline-flex gap-1">
                {calendarCounts.today > 0 ? (
                  <span
                    title={`${calendarCounts.today} today`}
                    className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-semibold text-white"
                  >
                    {calendarCounts.today}
                    <span className="sr-only"> today</span>
                  </span>
                ) : null}
                {calendarCounts.tomorrow > 0 ? (
                  <span
                    title={`${calendarCounts.tomorrow} tomorrow`}
                    className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-700"
                  >
                    {calendarCounts.tomorrow}
                    <span className="sr-only"> tomorrow</span>
                  </span>
                ) : null}
              </span>
            ) : null}
            {item.href === "/notifications" && unreadNotifications > 0 ? (
              <span className="ml-2 rounded-full bg-[#A05DD0] px-2 py-0.5 text-xs text-white">
                {unreadNotifications}
              </span>
            ) : null}
          </Link>
        );
      })}
      <div
        className={
          drawer
            ? "mt-3 flex flex-col gap-3 border-t border-[#E5E7EB] pt-4"
            : "flex flex-col gap-2 pt-2 lg:mt-2"
        }
      >
        <PushNotificationToggle compact />
        <div className="min-w-fit pl-3">
          <LogoutButton />
        </div>
      </div>
    </nav>
  );
}

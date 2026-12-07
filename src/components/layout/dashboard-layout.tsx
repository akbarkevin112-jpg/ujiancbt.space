"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import clsx from "clsx";
import LogoutButton from "@/components/ui/logout-button";
import Badge from "@/components/ui/badge";
import ThemeToggle from "@/components/ui/theme-toggle";
import NotificationBell from "@/components/layout/NotificationBell";
import WelcomeModal from "@/components/layout/WelcomeModal";
import NavProgress from "@/components/layout/NavProgress";
import ChatWidget from "@/components/chat/ChatWidget";
import AnnouncementBanner from "@/components/layout/AnnouncementBanner";
import MaintenanceBanner from "@/components/layout/MaintenanceBanner";
import SchoolBrand from "@/components/layout/SchoolBrand";
import { useDashboardIdentity } from "@/components/layout/useDashboardIdentity";

interface DashboardLayoutProps {
  children: React.ReactNode;
  role: "admin" | "teacher";
  userName: string;
  /** true bila pengguna adalah Guru Mandiri (teacher_solo) yang memakai shell /admin. */
  isSolo?: boolean;
}

interface NavChild {
  label: string;
  href: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  children?: NavChild[];
  /** Buka di tab baru supaya dashboard tetap terbuka, mis. saat memantau ujian. */
  newTab?: boolean;
}

const PANDUAN_NAV: NavItem = {
  label: "Panduan",
  href: "/panduan",
  newTab: true,
  icon: (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
      <path fillRule="evenodd" d="M2 10a8 8 0 1 1 16 0 8 8 0 0 1-16 0Zm6.39-2.91A.75.75 0 0 0 7.25 7.75v4.5a.75.75 0 0 0 1.14.66l3.75-2.25a.75.75 0 0 0 0-1.3L8.39 7.09Z" clipRule="evenodd" />
    </svg>
  ),
};

const ACCOUNT_ICON = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
    <path
      fillRule="evenodd"
      d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-5.5-2.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM10 12a5.99 5.99 0 0 0-4.793 2.39A6.483 6.483 0 0 0 10 16.5a6.483 6.483 0 0 0 4.793-2.11A5.99 5.99 0 0 0 10 12Z"
      clipRule="evenodd"
    />
  </svg>
);

const examCategoryChildren = (base: string): NavChild[] => [
  { label: "Ulangan Harian", href: `${base}?kategori=ulangan_harian` },
  { label: "Sumatif Tengah Semester", href: `${base}?kategori=sts` },
  { label: "Sumatif Akhir Semester", href: `${base}?kategori=sas` },
  { label: "Remedial", href: `${base}?kategori=remedial` },
];

const adminNav: NavItem[] = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M9.293 2.293a1 1 0 0 1 1.414 0l7 7A1 1 0 0 1 17 11h-1v6a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6H3a1 1 0 0 1-.707-1.707l7-7Z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    label: "Guru",
    href: "/admin/teachers",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path d="M10 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.465 14.493a1.23 1.23 0 0 0 .41 1.412A9.957 9.957 0 0 0 10 18c2.31 0 4.438-.784 6.131-2.1a1.23 1.23 0 0 0 .408-1.412A7.002 7.002 0 0 0 3.465 14.493Z" />
      </svg>
    ),
  },
  {
    label: "Ujian",
    href: "/admin/exams",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M3 3.5A1.5 1.5 0 0 1 4.5 2h6.879a1.5 1.5 0 0 1 1.06.44l4.122 4.12A1.5 1.5 0 0 1 17 7.622V16.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 16.5v-13Z" clipRule="evenodd" />
      </svg>
    ),
    children: examCategoryChildren("/admin/exams"),
  },
  {
    label: "Roster",
    href: "/admin/roster",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M1 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V6Zm4 1.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-.5 5a2.5 2.5 0 0 0-2.45 2.005A.5.5 0 0 0 2.5 16h4a.5.5 0 0 0 .45-.495A2.5 2.5 0 0 0 4.5 12.5Zm6-3a.75.75 0 0 0 0 1.5h4a.75.75 0 0 0 0-1.5h-4Zm0 2.5a.75.75 0 0 0 0 1.5h4a.75.75 0 0 0 0-1.5h-4Z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    label: "Bank Soal",
    href: "/admin/bank-soal",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path d="M2 3a1 1 0 00-1 1v1a1 1 0 001 1h16a1 1 0 001-1V4a1 1 0 00-1-1H2z" />
        <path fillRule="evenodd" d="M2 7.5h16l-.811 7.71a2 2 0 01-1.99 1.79H4.802a2 2 0 01-1.99-1.79L2 7.5zM7 11a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    label: "Kode SEB",
    href: "/admin/seb-codes",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    label: "Profil Sekolah",
    href: "/admin/sekolah",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path d="M10 2 2 6v2h16V6l-8-4ZM4 9.5v6H3v1.5h14V15.5h-1v-6h-2v6h-2v-6H8v6H6v-6H4Z" />
      </svg>
    ),
  },
  {
    label: "Langganan",
    href: "/admin/langganan",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path d="M1 4.25C1 3.56 1.56 3 2.25 3h15.5c.69 0 1.25.56 1.25 1.25v.5H1v-.5Z" />
        <path fillRule="evenodd" d="M1 6.5v9.25C1 16.44 1.56 17 2.25 17h15.5c.69 0 1.25-.56 1.25-1.25V6.5H1Zm3 6.75A.75.75 0 0 1 4.75 12.5h3.5a.75.75 0 0 1 0 1.5h-3.5A.75.75 0 0 1 4 13.25Z" clipRule="evenodd" />
      </svg>
    ),
  },
  { label: "Akun Saya", href: "/admin/akun", icon: ACCOUNT_ICON },
  PANDUAN_NAV,
];

const teacherNav: NavItem[] = [
  {
    label: "Dashboard",
    href: "/teacher",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M9.293 2.293a1 1 0 0 1 1.414 0l7 7A1 1 0 0 1 17 11h-1v6a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6H3a1 1 0 0 1-.707-1.707l7-7Z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    label: "Ujian",
    href: "/teacher/exams",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M3 3.5A1.5 1.5 0 0 1 4.5 2h6.879a1.5 1.5 0 0 1 1.06.44l4.122 4.12A1.5 1.5 0 0 1 17 7.622V16.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 16.5v-13Z" clipRule="evenodd" />
      </svg>
    ),
    children: examCategoryChildren("/teacher/exams"),
  },
  {
    label: "Ujian Dibagikan",
    href: "/teacher/shared",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.475l6.733-3.366A2.52 2.52 0 0 1 13 4.5Z" />
      </svg>
    ),
  },
  {
    label: "Roster",
    href: "/teacher/roster",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M1 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V6Zm4 1.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-.5 5a2.5 2.5 0 0 0-2.45 2.005A.5.5 0 0 0 2.5 16h4a.5.5 0 0 0 .45-.495A2.5 2.5 0 0 0 4.5 12.5Zm6-3a.75.75 0 0 0 0 1.5h4a.75.75 0 0 0 0-1.5h-4Zm0 2.5a.75.75 0 0 0 0 1.5h4a.75.75 0 0 0 0-1.5h-4Z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    label: "Kode SEB",
    href: "/teacher/seb-codes",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path fillRule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    label: "Bank Soal",
    href: "/teacher/bank-soal",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
        <path d="M2 3a1 1 0 00-1 1v1a1 1 0 001 1h16a1 1 0 001-1V4a1 1 0 00-1-1H2z" />
        <path fillRule="evenodd" d="M2 7.5h16l-.811 7.71a2 2 0 01-1.99 1.79H4.802a2 2 0 01-1.99-1.79L2 7.5zM7 11a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1z" clipRule="evenodd" />
      </svg>
    ),
  },
  { label: "Akun Saya", href: "/teacher/akun", icon: ACCOUNT_ICON },
  PANDUAN_NAV,
];

const NAV_BASE =
  "group relative flex items-center gap-3 rounded-[var(--radius-lg)] px-3 py-2.5 text-sm font-medium transition-colors duration-100";
const ACCENT_BAR =
  "absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-brand transition-opacity";

function NavEntry({
  item,
  role,
  pathname,
  onNavigate,
}: {
  item: NavItem;
  role: string;
  pathname: string;
  onNavigate: () => void;
}) {
  const base = item.href.split("?")[0];
  const active = base === `/${role}` ? pathname === base : pathname.startsWith(base);
  const [open, setOpen] = useState(active);
  const searchParams = useSearchParams();
  const currentKategori = searchParams.get("kategori");

  const stateClasses = active
    ? "bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]"
    : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]";

  if (!item.children?.length) {
    return (
      <Link href={item.href} target={item.newTab ? "_blank" : undefined} onClick={onNavigate} className={clsx(NAV_BASE, stateClasses)}>
        <span className={clsx(ACCENT_BAR, active ? "opacity-100" : "opacity-0")} />
        {item.icon}
        {item.label}
      </Link>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? `Tutup submenu ${item.label}` : `Buka submenu ${item.label}`}
        aria-expanded={open}
        className={clsx(NAV_BASE, "w-full text-left", stateClasses)}
      >
        <span className={clsx(ACCENT_BAR, active ? "opacity-100" : "opacity-0")} />
        {item.icon}
        <span className="flex-1">{item.label}</span>
        <svg viewBox="0 0 20 20" fill="currentColor" className={clsx("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")}>
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
        </svg>
      </button>
      {open && (
        <div className="mt-1 space-y-0.5 pl-9">
          {item.children.map((child) => {
            const childKategori = new URLSearchParams(child.href.split("?")[1] ?? "").get("kategori");
            const childActive = pathname.startsWith(base) && currentKategori === childKategori;
            return (
              <Link
                key={child.href}
                href={child.href}
                onClick={onNavigate}
                className={clsx(
                  "block rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors",
                  childActive
                    ? "bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]"
                    : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
                )}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

const SCHOOL_ONLY_HREFS = ["/admin/teachers", "/admin/sekolah"];

export default function DashboardLayout({ children, role, userName, isSolo = false }: DashboardLayoutProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Guru mandiri: pakai nav admin tanpa menu yang khusus sekolah.
  const navItems =
    role === "admin" ? (isSolo ? adminNav.filter((i) => !SCHOOL_ONLY_HREFS.includes(i.href)) : adminNav) : teacherNav;
  const roleLabel = role === "admin" ? (isSolo ? "Guru Mandiri" : "Admin") : "Guru";

  return (
    <div className="flex min-h-screen">
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <Suspense fallback={null}>
        <ChatWidget />
      </Suspense>
      <WelcomeModal />
      {/* ── Mobile Overlay ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:self-start lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center gap-3 border-b border-[var(--color-border)] px-4 sm:px-5">
          <SchoolBrand />
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => (
            <NavEntry
              key={item.href}
              item={item}
              role={role}
              pathname={pathname}
              onNavigate={() => setSidebarOpen(false)}
            />
          ))}
        </nav>

      </aside>

      {/* ── Main ── */}
      {/* Yang di-scroll adalah jendela (bukan <main>), jadi elemen `sticky` di dalam halaman
          (top bar, kartu ringkasan, bar aksi massal) ikut menempel saat di-scroll.
          Jangan pakai overflow-hidden/auto di sini: itu membuat kontainer scroll baru yang
          tidak pernah scroll sehingga sticky mati. overflow-x-clip memotong konten lebar
          tanpa membuat kontainer scroll. */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)]/80 px-4 backdrop-blur-sm lg:px-8">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-[var(--radius-md)] p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)] lg:hidden"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
              <path fillRule="evenodd" d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75ZM2 10a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Zm0 5.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z" clipRule="evenodd" />
            </svg>
          </button>
          
          {/* Breadcrumbs */}
          <nav className="flex items-center text-sm font-medium text-[var(--color-text-muted)]">
            <Link href={`/${role}`} className="hover:text-[var(--color-primary-light)] transition-colors">
              Dashboard
            </Link>
            {pathname !== `/${role}` && pathname.split("/").filter(Boolean).map((segment, idx, arr) => {
              if (idx === 0 && (segment === "admin" || segment === "teacher")) return null; // Skip root role in breadcrumbs

              const href = `/${arr.slice(0, idx + 1).join("/")}`;
              const isLast = idx === arr.length - 1;
              const formattedSegment = segment.replace(/-/g, " ").replace(/\b\w/g, l => l.toUpperCase());

              // Skip UUIDs in breadcrumbs to make it cleaner
              const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(segment);
              if (isUUID) {
                return (
                  <React.Fragment key={href}>
                    <span className="mx-2 text-[var(--color-border)]">/</span>
                    <span className={isLast ? "text-[var(--color-text)] font-semibold truncate max-w-[100px]" : "truncate max-w-[100px]"}>
                      {segment.slice(0, 8)}...
                    </span>
                  </React.Fragment>
                );
              }

              return (
                <React.Fragment key={href}>
                  <span className="mx-2 text-[var(--color-border)]">/</span>
                  {isLast ? (
                    <span className="text-[var(--color-text)] font-semibold">{formattedSegment}</span>
                  ) : (
                    <Link href={href} className="hover:text-[var(--color-primary-light)] transition-colors">
                      {formattedSegment}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {/* Profil + Tema + Keluar (kanan atas, selaras) */}
          <div className="ml-auto flex items-center gap-3">
            <HeaderProfile
              href={role === "admin" ? "/admin/akun" : "/teacher/akun"}
              userName={userName}
              roleLabel={roleLabel}
              badgeVariant={role === "admin" && !isSolo ? "danger" : "success"}
            />
            {(role === "admin" || role === "teacher") && <NotificationBell />}
            <ThemeToggle />
            <LogoutButton />
          </div>
        </header>

        <MaintenanceBanner />
        <AnnouncementBanner />

        {/* Content */}
        <main className="surface-mesh flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Profil di kanan atas: bisa diklik ke halaman Akun Saya (foto & kata sandi). */
function HeaderProfile({
  href,
  userName,
  roleLabel,
  badgeVariant,
}: {
  href: string;
  userName: string;
  roleLabel: string;
  badgeVariant: "danger" | "success";
}) {
  const identity = useDashboardIdentity();
  const avatarUrl = identity?.avatarUrl ?? null;
  return (
    <Link
      href={href}
      title="Akun Saya — foto profil & kata sandi"
      className="group flex items-center gap-2.5 rounded-[var(--radius-lg)] p-1 transition-colors hover:bg-[var(--color-surface-light)] sm:pr-2"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-brand text-xs font-bold uppercase text-white shadow-token-sm ring-2 ring-transparent transition group-hover:ring-[var(--color-primary-light)]/40">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          userName.charAt(0)
        )}
      </div>
      <div className="hidden min-w-0 sm:block">
        <p className="max-w-[160px] truncate text-sm font-medium leading-tight">{userName}</p>
        <Badge variant={badgeVariant} className="mt-0.5">
          {roleLabel}
        </Badge>
      </div>
    </Link>
  );
}

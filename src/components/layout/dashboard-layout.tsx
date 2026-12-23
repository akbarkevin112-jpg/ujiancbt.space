"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { useTheme } from "next-themes";
import { logoutAction } from "@/app/(auth)/actions";
import Icon, { type IconName } from "@/components/ui/icon";
import { EXAM_CATEGORIES, EXAM_CATEGORY_LABELS } from "@/types";
import { waLink } from "@/lib/legal";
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

interface NavItem {
  label: string;
  href: string;
  icon: IconName;
  /** Buka di tab baru supaya dashboard tetap terbuka, mis. saat memantau ujian. */
  newTab?: boolean;
  /** Judul kelompok kecil yang tampil di atas menu ini. */
  group?: string;
  /** Menu yang dibuka-tutup dan berisi kategori ujian (?kategori=). */
  examCategories?: boolean;
}

const PANDUAN_NAV: NavItem = { label: "Panduan", href: "/panduan", icon: "play", newTab: true };

// "Akun saya" juga ada di menu akun kanan atas, bersama pilihan tema dan tombol keluar.
const adminNav: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: "grid" },
  { label: "Ujian", href: "/admin/exams", icon: "exam", examCategories: true },
  { label: "Bank soal", href: "/admin/bank-soal", icon: "book" },
  { label: "Roster", href: "/admin/roster", icon: "users" },
  { label: "Kode SEB", href: "/admin/seb-codes", icon: "shield" },
  { label: "Guru", href: "/admin/teachers", icon: "usercheck", group: "Sekolah" },
  { label: "Profil sekolah", href: "/admin/sekolah", icon: "school" },
  { label: "Langganan", href: "/admin/langganan", icon: "card" },
  { label: "Akun saya", href: "/admin/akun", icon: "user" },
  PANDUAN_NAV,
];

const teacherNav: NavItem[] = [
  { label: "Dashboard", href: "/teacher", icon: "grid" },
  { label: "Ujian saya", href: "/teacher/exams", icon: "exam", examCategories: true },
  { label: "Dibagikan ke saya", href: "/teacher/shared", icon: "share" },
  { label: "Bank soal", href: "/teacher/bank-soal", icon: "book" },
  { label: "Roster", href: "/teacher/roster", icon: "users" },
  { label: "Kode SEB", href: "/teacher/seb-codes", icon: "shield" },
  { label: "Akun saya", href: "/teacher/akun", icon: "user" },
  PANDUAN_NAV,
];

/** Isi dropdown menu Ujian: semua ujian, lalu satu tautan per kategori. */
function ExamCategoryLinks({ base, pathname, onNavigate }: { base: string; pathname: string; onNavigate: () => void }) {
  const current = useSearchParams().get("kategori");
  const links = [
    { key: null as string | null, label: "Semua ujian", href: base },
    ...EXAM_CATEGORIES.map((cat) => ({
      key: cat as string | null,
      label: EXAM_CATEGORY_LABELS[cat].full,
      href: `${base}?kategori=${cat}`,
    })),
  ];
  return (
    <ul className="mt-0.5 space-y-0.5 pl-[33px]">
      {links.map((link) => {
        const active = pathname === base && current === link.key;
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "block rounded-[var(--radius-md)] px-3 py-[7px] text-sm transition-colors",
                active
                  ? "bg-[var(--color-nav-active)] font-semibold text-white"
                  : "text-[var(--color-nav-text)] hover:bg-[var(--color-nav-active)] hover:text-white"
              )}
            >
              {link.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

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
  const active = item.href === `/${role}` ? pathname === item.href : pathname.startsWith(item.href);
  const [open, setOpen] = useState(active);

  if (item.examCategories) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={clsx(
            "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-[9px] text-left text-[15px] transition-colors hover:bg-[var(--color-nav-active)] hover:text-white",
            active ? "font-semibold text-white" : "text-[var(--color-nav-text)]",
            active && !open && "bg-[var(--color-nav-active)]"
          )}
        >
          <Icon name={item.icon} />
          <span className="flex-1">{item.label}</span>
          <Icon name="chevd" size={16} className={clsx("transition-transform", open && "rotate-180")} />
        </button>
        {open && (
          <Suspense fallback={null}>
            <ExamCategoryLinks base={item.href} pathname={pathname} onNavigate={onNavigate} />
          </Suspense>
        )}
      </div>
    );
  }

  return (
    <>
      {item.group && (
        <p className="mx-3 mb-1 mt-4 text-[13px] text-[var(--color-nav-soft)]">{item.group}</p>
      )}
      <Link
        href={item.href}
        target={item.newTab ? "_blank" : undefined}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={clsx(
          "flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-[9px] text-[15px] transition-colors",
          active
            ? "bg-[var(--color-nav-active)] font-semibold text-white"
            : "text-[var(--color-nav-text)] hover:bg-[var(--color-nav-active)] hover:text-white"
        )}
      >
        <Icon name={item.icon} />
        {item.label}
      </Link>
    </>
  );
}

/** Nama yang tampil di jejak lokasi (breadcrumb) untuk tiap bagian URL. */
const CRUMB_LABELS: Record<string, string> = {
  exams: "Ujian",
  teachers: "Guru",
  "bank-soal": "Bank soal",
  "seb-codes": "Kode SEB",
  sekolah: "Profil sekolah",
  langganan: "Langganan",
  akun: "Akun saya",
  roster: "Roster",
  shared: "Dibagikan ke saya",
  rapor: "Rapor",
  monitor: "Live Monitor",
  results: "Hasil",
  grade: "Koreksi essay",
  questions: "Soal",
  import: "Impor",
  edit: "Pengaturan",
  create: "Buat baru",
  preview: "Pratinjau",
};

const SCHOOL_ONLY_HREFS = ["/admin/teachers", "/admin/sekolah"];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function DashboardLayout({ children, role, userName, isSolo = false }: DashboardLayoutProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Guru mandiri: pakai nav admin tanpa menu yang khusus sekolah.
  const navItems =
    role === "admin" ? (isSolo ? adminNav.filter((i) => !SCHOOL_ONLY_HREFS.includes(i.href)) : adminNav) : teacherNav;
  const roleLabel = role === "admin" ? (isSolo ? "Guru Mandiri" : "Admin sekolah") : "Guru";
  // Guru (dan guru mandiri) paling sering membuat ujian: tombolnya di atas menu.
  const createHref = role === "teacher" ? "/teacher/exams/create" : "/admin/exams/create";
  const accountHref = role === "admin" ? "/admin/akun" : "/teacher/akun";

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
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Menu samping (navy) ── */}
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col gap-5 bg-[var(--color-nav)] px-3.5 py-5 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:self-start lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center gap-2.5 px-1.5">
          <SchoolBrand />
        </div>

        <Link
          href={createHref}
          onClick={() => setSidebarOpen(false)}
          className="flex items-center justify-center gap-2 rounded-[var(--radius-md)] bg-white px-3.5 py-2.5 text-[15px] font-medium text-[#0e1a4f] transition-opacity hover:opacity-90"
        >
          <Icon name="plus" size={16} strokeWidth={2.4} />
          Buat ujian
        </Link>

        <nav aria-label="Menu utama" className="custom-scrollbar flex flex-1 flex-col gap-0.5 overflow-y-auto">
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

        <div className="border-t border-[var(--color-nav-line)] px-3 pt-3.5 text-sm text-[var(--color-nav-text)]">
          Ada yang macet?{" "}
          <a href={waLink()} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline-offset-2 hover:underline">
            Chat WhatsApp
          </a>
        </div>
      </aside>

      {/* ── Main ── */}
      {/* Yang di-scroll adalah jendela (bukan <main>), jadi elemen `sticky` di dalam halaman
          (top bar, kartu ringkasan, bar aksi massal) ikut menempel saat di-scroll.
          Jangan pakai overflow-hidden/auto di sini: itu membuat kontainer scroll baru yang
          tidak pernah scroll sehingga sticky mati. overflow-x-clip memotong konten lebar
          tanpa membuat kontainer scroll. */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 lg:px-8">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu"
            className="rounded-[var(--radius-md)] p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] lg:hidden"
          >
            <Icon name="menu" size={20} />
          </button>

          <Breadcrumbs role={role} pathname={pathname} />

          <div className="ml-auto flex items-center gap-2.5">
            {(role === "admin" || role === "teacher") && <NotificationBell />}
            <AccountMenu href={accountHref} userName={userName} roleLabel={roleLabel} />
          </div>
        </header>

        <MaintenanceBanner />
        <AnnouncementBanner />

        <main className="flex-1 px-4 py-6 lg:px-9 lg:py-7">{children}</main>
      </div>
    </div>
  );
}

function Breadcrumbs({ role, pathname }: { role: string; pathname: string }) {
  const parts = pathname.split("/").filter(Boolean).slice(1); // tanpa /admin atau /teacher
  const items = [{ href: `/${role}`, label: "Dashboard" }];
  parts.forEach((segment, idx) => {
    const href = `/${role}/${parts.slice(0, idx + 1).join("/")}`;
    if (UUID_RE.test(segment)) {
      // Halaman detail tidak punya alamat sendiri: tampilkan sebagai teks saja.
      items.push({ href: "", label: parts[idx - 1] === "exams" ? "Detail ujian" : "Detail" });
      return;
    }
    // Guru melihat menunya sebagai "Ujian saya"; samakan jejak lokasinya.
    const label = segment === "exams" && role === "teacher" ? "Ujian saya" : CRUMB_LABELS[segment];
    items.push({ href, label: label ?? segment.replace(/-/g, " ") });
  });
  return (
    <nav aria-label="Lokasi" className="hidden min-w-0 items-center text-sm text-[var(--color-text-muted)] sm:flex">
      {items.map((it, i) => {
        const last = i === items.length - 1;
        return (
          <React.Fragment key={`${it.href}-${i}`}>
            {i > 0 && (
              <span aria-hidden="true" className="mx-2 text-[var(--color-border-light)]">
                /
              </span>
            )}
            {last || !it.href ? (
              <span className={clsx("truncate", last && "text-[var(--color-text)]")}>{it.label}</span>
            ) : (
              <Link href={it.href} className="truncate hover:text-[var(--color-text)]">
                {it.label}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

/** Nama di kanan atas membuka menu akun: Akun saya, tampilan terang/gelap, panduan, keluar. */
function AccountMenu({ href, userName, roleLabel }: { href: string; userName: string; roleLabel: string }) {
  const identity = useDashboardIdentity();
  const avatarUrl = identity?.avatarUrl ?? null;
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const dark = mounted && resolvedTheme === "dark";
  const initials =
    userName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?";
  const item =
    "flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[15px] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]";

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu akun"
        className="flex items-center gap-2.5 rounded-[var(--radius-md)] p-1 text-left hover:bg-[var(--color-surface-hover)] sm:pr-2"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0e1a4f] text-sm font-semibold text-white">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block max-w-[180px] truncate text-[15px] font-medium leading-tight">{userName}</span>
          <span className="block text-[13px] text-[var(--color-text-muted)]">{roleLabel}</span>
        </span>
        <Icon name="chevd" size={16} className="hidden text-[var(--color-text-muted)] sm:block" />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-dialog-in absolute right-0 top-full z-50 mt-1.5 w-60 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] py-1.5 shadow-token-lg"
        >
          <Link href={href} role="menuitem" onClick={() => setOpen(false)} className={item}>
            <Icon name="user" size={16} className="text-[var(--color-text-muted)]" />
            Akun saya
          </Link>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={dark}
            onClick={() => setTheme(dark ? "light" : "dark")}
            className={item}
          >
            <Icon name={dark ? "moon" : "sun"} size={16} className="text-[var(--color-text-muted)]" />
            <span className="flex-1">Tampilan</span>
            <span className="text-sm text-[var(--color-text-muted)]">{dark ? "Gelap" : "Terang"}</span>
          </button>
          <Link href="/panduan" target="_blank" role="menuitem" onClick={() => setOpen(false)} className={item}>
            <Icon name="play" size={16} className="text-[var(--color-text-muted)]" />
            Panduan
          </Link>
          <div className="my-1.5 border-t border-[var(--color-border)]" />
          <form action={logoutAction}>
            <button type="submit" role="menuitem" className={item}>
              <Icon name="logout" size={16} className="text-[var(--color-text-muted)]" />
              Keluar
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

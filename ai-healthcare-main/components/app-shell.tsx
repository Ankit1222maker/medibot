"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Bell,
  Bot,
  Building2,
  ChevronDown,
  ClipboardList,
  Compass,
  HeartPulse,
  LayoutDashboard,
  MapPin,
  Menu,
  IndianRupee,
  Siren,
  Sparkles,
  Stethoscope,
  WalletCards,
} from "lucide-react";
import { useState } from "react";

const patientLinks = [
  { href: "/patient", label: "Overview", icon: LayoutDashboard },
  { href: "/patient/assistant", label: "Care assistant", icon: Bot },
  { href: "/patient/estimator", label: "Cost estimator", icon: WalletCards },
  { href: "/patient/discovery", label: "Find care", icon: Compass },
  { href: "/patient/compare", label: "Compare hospitals", icon: Building2 },
  { href: "/patient/planner", label: "My care plan", icon: ClipboardList },
  { href: "/patient/reports", label: "Report reader", icon: Activity },
  { href: "/patient/emergency", label: "Emergency", icon: Siren },
];

export function AppShell({
  children,
  title,
  subtitle,
  mode = "patient",
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  mode?: "patient" | "admin";
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const links =
    mode === "admin"
      ? [
          { href: "/admin", label: "Overview", icon: LayoutDashboard },
          { href: "/admin/pricing", label: "Pricing & availability", icon: IndianRupee },
        ]
      : patientLinks;

  return (
    <div className="min-h-screen bg-canvas">
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-[248px] flex-col border-r border-line bg-white px-4 py-6 transition-transform lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Link href="/patient" className="flex items-center gap-3 px-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-white">
            <HeartPulse size={22} />
          </span>
          <span>
            <span className="block text-[17px] font-bold tracking-tight text-ink">
              AarogyaPath
            </span>
            <span className="block text-[11px] font-medium text-muted">
              CARE, WITH CLARITY
            </span>
          </span>
        </Link>

        <div className="mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#98a49f]">
          {mode === "admin" ? "Workspace" : "Your healthcare"}
        </div>
        <nav className="mt-3 flex flex-1 flex-col gap-1">
          {links.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/patient"
                ? pathname === href
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                  active
                    ? "bg-mint text-forest"
                    : "text-[#64746e] hover:bg-[#f4f7f5] hover:text-ink"
                }`}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                {label}
                {label === "Emergency" && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-[#e77c68]" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="rounded-2xl bg-[#f2f7f4] p-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-forest">
            <Sparkles size={15} /> Care, made simpler
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            Compare transparent estimates and plan the next step that works for you.
          </p>
        </div>

        <Link
          href={mode === "admin" ? "/patient" : "/admin"}
          className="mt-4 flex items-center justify-between rounded-xl border border-line px-3 py-3 text-[12px] font-semibold text-ink hover:bg-canvas"
        >
          <span className="flex items-center gap-2">
            {mode === "admin" ? <HeartPulse size={16} /> : <Building2 size={16} />}
            {mode === "admin" ? "Patient view" : "Admin workspace"}
          </span>
          <ArrowUpRight size={15} className="text-muted" />
        </Link>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-line bg-white/95 px-5 backdrop-blur md:px-8">
          <button
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-lg p-2 text-muted hover:bg-canvas lg:hidden"
            aria-label="Toggle navigation"
          >
            <Menu size={20} />
          </button>
          <div className="hidden items-center gap-2 text-[12px] text-muted sm:flex">
            <MapPin size={15} className="text-forest" />
            <span>Care across Madhya Pradesh and India</span>
            <ChevronDown size={14} />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <button
              aria-label="Notifications"
              className="relative rounded-full p-2 text-muted hover:bg-canvas"
            >
              <Bell size={18} />
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-forest" />
            </button>
            <div className="flex items-center gap-2 border-l border-line pl-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e4eee8] text-[12px] font-bold text-forest">
                AP
              </div>
              <span className="hidden text-[12px] font-semibold text-ink sm:block">
                {mode === "admin" ? "Care partner" : "Guest patient"}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-5 py-7 md:px-8 md:py-9">
          <div className="mb-7">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.13em] text-forest">
              {mode === "admin" ? <Stethoscope size={14} /> : <HeartPulse size={14} />}
              {mode === "admin" ? "Healthcare partner" : "Your care journey"}
            </div>
            <h1 className="text-[26px] font-semibold tracking-tight text-ink md:text-[30px]">
              {title}
            </h1>
            <p className="mt-1.5 text-[13px] text-muted">{subtitle}</p>
          </div>
          {children}
        </main>
      </div>
      {menuOpen && (
        <button
          className="fixed inset-0 z-20 bg-ink/20 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
    </div>
  );
}

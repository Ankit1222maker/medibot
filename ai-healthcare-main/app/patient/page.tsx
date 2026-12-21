import Link from "next/link";
import {
  ArrowRight,
  Bot,
  ClipboardCheck,
  MapPin,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";

const shortcuts = [
  {
    href: "/patient/assistant",
    icon: Bot,
    title: "Talk to your care assistant",
    detail: "Share what’s on your mind in English or Hindi",
    color: "bg-[#e6f4ee] text-forest",
  },
  {
    href: "/patient/estimator",
    icon: WalletCards,
    title: "Understand treatment costs",
    detail: "Get a transparent, itemized price range",
    color: "bg-[#f0ecfb] text-[#7761ad]",
  },
  {
    href: "/patient/discovery",
    icon: MapPin,
    title: "Find care near you",
    detail: "Explore hospitals and specialists",
    color: "bg-[#fbf0e7] text-[#bf7943]",
  },
  {
    href: "/patient/planner",
    icon: ClipboardCheck,
    title: "Plan your next steps",
    detail: "Keep budgets and appointments together",
    color: "bg-[#eaf0fb] text-[#5b78aa]",
  },
];

export default function PatientHome() {
  return (
    <AppShell
      title="Good care starts with a clear next step."
      subtitle="A thoughtful place to explore care options, understand costs, and plan ahead."
    >
      <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="relative overflow-hidden rounded-[24px] bg-[#1f7057] p-7 text-white md:p-9">
          <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border border-white/10" />
          <div className="absolute -right-2 -top-12 h-44 w-44 rounded-full border border-white/10" />
          <div className="relative max-w-[520px]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]">
              <ShieldCheck size={13} /> Here to help you navigate
            </span>
            <h2 className="mt-5 text-[26px] font-semibold leading-tight md:text-[32px]">
              Care that makes sense for you, and your budget.
            </h2>
            <p className="mt-3 max-w-[420px] text-[13px] leading-relaxed text-white/75">
              Compare local facilities, explore indicative treatment costs, and
              make an informed plan at your own pace.
            </p>
            <Link
              href="/patient/estimator"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12px] font-semibold text-forest hover:bg-[#f1f7f3]"
            >
              Explore care costs <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        <div className="rounded-[24px] border border-line bg-white p-6 shadow-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-semibold text-ink">A good place to start</p>
              <p className="mt-1 text-[11px] text-muted">Simple support, whenever you need it</p>
            </div>
            <span className="rounded-full bg-mint px-2.5 py-1 text-[10px] font-semibold text-forest">
              EN · हिं
            </span>
          </div>
          <div className="mt-5 rounded-2xl bg-[#f5f8f6] p-4">
            <div className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-forest shadow-sm">
                <Bot size={17} />
              </span>
              <p className="text-[12px] leading-relaxed text-[#52645d]">
                “I can help you find the right kind of care and make sense of
                costs. I’m not a doctor, but I can help you prepare for a
                conversation with one.”
              </p>
            </div>
            <Link
              href="/patient/assistant"
              className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-forest"
            >
              Start a conversation <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">What would help today?</h2>
            <p className="mt-1 text-[12px] text-muted">Choose a place to begin. You’re in control.</p>
          </div>
          <Link href="/patient/discovery" className="hidden items-center gap-1 text-[11px] font-semibold text-forest sm:flex">
            Explore all <ArrowRight size={13} />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {shortcuts.map(({ href, icon: Icon, title, detail, color }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-2xl border border-line bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:border-[#c5dace]"
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
                <Icon size={19} />
              </span>
              <h3 className="mt-4 text-[13px] font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 min-h-9 text-[11px] leading-relaxed text-muted">{detail}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-forest">
                Get started <ArrowRight size={12} className="transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}

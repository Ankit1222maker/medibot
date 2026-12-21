import { AppShell } from "@/components/app-shell";
import { ArrowRight, BarChart3, Clock3, IndianRupee } from "lucide-react";
import Link from "next/link";

export default function AdminHome() {
  return (
    <AppShell
      mode="admin"
      title="A clearer view of your care services."
      subtitle="Manage your facility’s listed pricing and availability details."
    >
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: BarChart3, label: "Facility profile", value: "Ready to manage" },
          { icon: IndianRupee, label: "Pricing updates", value: "Transparent estimates" },
          { icon: Clock3, label: "Availability", value: "Keep details current" },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-forest">
              <Icon size={18} />
            </span>
            <p className="mt-4 text-[11px] font-medium text-muted">{label}</p>
            <p className="mt-1 text-[15px] font-semibold text-ink">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 rounded-2xl border border-line bg-white p-6 shadow-card">
        <p className="text-[14px] font-semibold text-ink">Keep your information useful</p>
        <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
          Review indicative pricing and service listings so patients can compare
          care options with context. Changes apply to the local demonstration
          dataset and are not an official quotation.
        </p>
        <Link
          href="/admin/pricing"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-[12px] font-semibold text-white hover:bg-[#185c47]"
        >
          Manage indicative pricing <ArrowRight size={15} />
        </Link>
      </div>
    </AppShell>
  );
}

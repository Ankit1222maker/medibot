"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import type { Hospital, Treatment } from "@/lib/types";
import {
  Building2,
  CheckCircle2,
  Clock3,
  IndianRupee,
  KeyRound,
  LoaderCircle,
  Save,
  ShieldCheck,
} from "lucide-react";

type Facility = Hospital & { cityTier: string };
type ServiceSettings = { availability: string; services: string[] };
type PricingEntry = {
  hospitalId: string;
  treatmentId: string;
  multiplier: number;
  updatedAt: string;
};

function headers(key: string) {
  return {
    "Content-Type": "application/json",
    ...(key ? { Authorization: `Bearer ${key}` } : {}),
  };
}

export default function AdminPricingPage() {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [serviceOptions, setServiceOptions] = useState<string[]>([]);
  const [settings, setSettings] = useState<Record<string, ServiceSettings>>({});
  const [entries, setEntries] = useState<PricingEntry[]>([]);
  const [hospitalId, setHospitalId] = useState("");
  const [treatmentId, setTreatmentId] = useState("");
  const [multiplier, setMultiplier] = useState(1);
  const [adminKey, setAdminKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingPrice, setSavingPrice] = useState(false);
  const [savingServices, setSavingServices] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedFacility = facilities.find((item) => item.id === hospitalId);
  const selectedSettings = settings[hospitalId];
  const currentEntry = useMemo(
    () => entries.find((item) => item.hospitalId === hospitalId && item.treatmentId === treatmentId),
    [entries, hospitalId, treatmentId],
  );

  useEffect(() => {
    const storedKey = window.sessionStorage.getItem("aarogyapath-admin-key") ?? "";
    setAdminKey(storedKey);
    Promise.all([
      fetch("/api/facilities").then((response) => response.json()),
      fetch("/api/healthcare").then((response) => response.json()),
      fetch("/api/admin/facilities").then((response) => response.json()),
      fetch("/api/admin/pricing").then((response) => response.json()),
    ])
      .then(([facilityData, healthcare, serviceData, pricingData]) => {
        setFacilities(facilityData.facilities);
        setTreatments(healthcare.treatments);
        setServiceOptions(serviceData.serviceOptions);
        setSettings(
          Object.fromEntries(
            serviceData.facilities.map(
              (facility: { id: string; availability: string; services: string[] }) => [
                facility.id,
                { availability: facility.availability, services: facility.services },
              ],
            ),
          ),
        );
        setEntries(pricingData.entries);
        setHospitalId(facilityData.facilities[0]?.id ?? "");
        setTreatmentId(healthcare.treatments[0]?.id ?? "");
      })
      .catch(() => setError("Administrator data could not be loaded. Please refresh."))
      .finally(() => setLoading(false));
  }, []);

  function updateAdminKey(value: string) {
    setAdminKey(value);
    if (value) window.sessionStorage.setItem("aarogyapath-admin-key", value);
    else window.sessionStorage.removeItem("aarogyapath-admin-key");
  }

  async function savePricing(event: FormEvent) {
    event.preventDefault();
    setSavingPrice(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/pricing", {
        method: "PATCH",
        headers: headers(adminKey),
        body: JSON.stringify({ hospitalId, treatmentId, multiplier }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Pricing could not be saved.");
      const refreshed = await fetch("/api/admin/pricing").then((item) => item.json());
      setEntries(refreshed.entries);
      setNotice("Indicative pricing adjustment saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Pricing could not be saved.");
    } finally {
      setSavingPrice(false);
    }
  }

  async function saveServices(event: FormEvent) {
    event.preventDefault();
    if (!selectedSettings) return;
    setSavingServices(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/facilities", {
        method: "PATCH",
        headers: headers(adminKey),
        body: JSON.stringify({
          hospitalId,
          availability: selectedSettings.availability,
          services: selectedSettings.services,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Facility details could not be saved.");
      setFacilities((current) =>
        current.map((facility) =>
          facility.id === hospitalId
            ? { ...facility, availability: result.availability, services: result.services }
            : facility,
        ),
      );
      setNotice("Facility services and availability saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Facility details could not be saved.");
    } finally {
      setSavingServices(false);
    }
  }

  function toggleService(service: string) {
    if (!selectedSettings) return;
    setSettings((current) => ({
      ...current,
      [hospitalId]: {
        ...selectedSettings,
        services: selectedSettings.services.includes(service)
          ? selectedSettings.services.filter((item) => item !== service)
          : [...selectedSettings.services, service],
      },
    }));
  }

  return (
    <AppShell
      mode="admin"
      title="Keep your care information current."
      subtitle="Update indicative pricing, services, and availability for your facility."
    >
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-[10px] text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-mint px-3 py-2 text-[10px] text-forest"><CheckCircle2 size={14} /> {notice}</p>}
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#e7e4d7] bg-[#fffdf7] p-4">
        <KeyRound size={16} className="text-[#9b7a3d]" />
        <div className="min-w-[220px] flex-1">
          <label htmlFor="admin-key" className="text-[10px] font-semibold text-ink">Administrator access key</label>
          <p className="mt-0.5 text-[9px] text-muted">Local development allows demo writes. Production requires ADMIN_API_KEY.</p>
        </div>
        <input id="admin-key" type="password" autoComplete="current-password" value={adminKey} onChange={(event) => updateAdminKey(event.target.value)} placeholder="Enter configured key" className="w-full max-w-[280px] rounded-lg border border-line bg-white px-3 py-2 text-[10px] text-ink outline-none focus:border-forest" />
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-12 text-[11px] text-muted"><LoaderCircle size={15} className="animate-spin" /> Loading facility settings…</div>
      ) : (
        <>
          <label className="mb-5 block max-w-[460px] text-[10px] font-semibold text-[#566760]">
            Facility
            <select value={hospitalId} onChange={(event) => setHospitalId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest">
              {facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name} · {facility.city}</option>)}
            </select>
          </label>

          <div className="grid gap-5 xl:grid-cols-2">
            <form onSubmit={savePricing} className="rounded-[22px] border border-line bg-white p-5 shadow-card md:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-forest"><IndianRupee size={17} /></span>
                <div><h2 className="text-[13px] font-semibold text-ink">Indicative treatment pricing</h2><p className="mt-0.5 text-[9px] text-muted">Adjust this facility’s synthetic estimate multiplier.</p></div>
              </div>
              <label className="mt-5 block text-[10px] font-semibold text-[#566760]">
                Treatment
                <select value={treatmentId} onChange={(event) => setTreatmentId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest">
                  {treatments.map((treatment) => <option key={treatment.id} value={treatment.id}>{treatment.name}</option>)}
                </select>
              </label>
              <div className="mt-4 rounded-xl bg-[#f7f9f7] p-4">
                <div className="flex items-center justify-between text-[10px] font-semibold text-ink"><span>Pricing factor</span><span>{multiplier.toFixed(2)}×</span></div>
                <input type="range" min="0.5" max="2" step="0.05" value={multiplier} onChange={(event) => setMultiplier(Number(event.target.value))} className="mt-3 w-full accent-forest" />
                <div className="flex justify-between text-[8px] text-muted"><span>0.50× · lower estimate</span><span>2.00× · higher estimate</span></div>
              </div>
              <p className="mt-3 text-[9px] text-muted">{currentEntry ? `Last saved ${new Date(currentEntry.updatedAt).toLocaleString("en-IN")}` : "No facility-specific adjustment saved for this treatment."}</p>
              <button type="submit" disabled={savingPrice || !selectedFacility} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-[10px] font-semibold text-white hover:bg-[#185c47] disabled:opacity-50">
                {savingPrice ? <LoaderCircle size={13} className="animate-spin" /> : <Save size={13} />} Save pricing adjustment
              </button>
            </form>

            <form onSubmit={saveServices} className="rounded-[22px] border border-line bg-white p-5 shadow-card md:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef2fa] text-[#6479a5]"><Building2 size={17} /></span>
                <div><h2 className="text-[13px] font-semibold text-ink">Services and availability</h2><p className="mt-0.5 text-[9px] text-muted">Keep the public directory listing up to date.</p></div>
              </div>
              {selectedSettings && (
                <>
                  <label className="mt-5 block text-[10px] font-semibold text-[#566760]">
                    Availability
                    <select value={selectedSettings.availability} onChange={(event) => setSettings((current) => ({ ...current, [hospitalId]: { ...selectedSettings, availability: event.target.value } }))} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest">
                      <option>Available</option><option>Limited</option>
                    </select>
                  </label>
                  <fieldset className="mt-4">
                    <legend className="text-[10px] font-semibold text-[#566760]">Listed services</legend>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {serviceOptions.map((service) => (
                        <label key={service} className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-[9px] text-[#566760]">
                          <input type="checkbox" checked={selectedSettings.services.includes(service)} onChange={() => toggleService(service)} className="accent-forest" /> {service}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </>
              )}
              <button type="submit" disabled={savingServices || !selectedSettings} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#dce7df] px-4 py-2.5 text-[10px] font-semibold text-forest hover:bg-[#f4f8f5] disabled:opacity-50">
                {savingServices ? <LoaderCircle size={13} className="animate-spin" /> : <Clock3 size={13} />} Save facility details
              </button>
            </form>
          </div>

          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-[#e2ece5] bg-[#f5f9f6] p-4">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-forest" />
            <p className="text-[9px] leading-relaxed text-[#607168]">This demonstration stores changes in a local SQLite database. Pricing inputs create indicative estimates only, not official hospital tariffs. Production use requires administrator authentication and a deployment-grade persistent database.</p>
          </div>
        </>
      )}
    </AppShell>
  );
}

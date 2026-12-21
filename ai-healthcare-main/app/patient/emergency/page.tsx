"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import type { City } from "@/lib/types";
import {
  AlertTriangle,
  Ambulance,
  ArrowUpRight,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Phone,
  Siren,
} from "lucide-react";

const FacilityMap = dynamic(() => import("@/components/facility-map"), {
  ssr: false,
  loading: () => <div className="flex h-[340px] items-center justify-center rounded-2xl bg-[#edf2ee] text-[11px] text-muted">Loading emergency map…</div>,
});

type EmergencyFacility = {
  id: string;
  name: string;
  city: string;
  category: string;
  address: string;
  availability: string;
  services: string[];
  latitude: number;
  longitude: number;
  distanceKm: number;
};
type EmergencyResponse = {
  emergencyNumber: string;
  note: string;
  facilities: EmergencyFacility[];
};

function distanceBetween(a: [number, number], b: [number, number]) {
  const [lat1, lon1] = a.map((value) => (value * Math.PI) / 180);
  const [lat2, lon2] = b.map((value) => (value * Math.PI) / 180);
  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export default function EmergencyPage() {
  const [cities, setCities] = useState<City[]>([]);
  const [city, setCity] = useState("Bhopal");
  const [data, setData] = useState<EmergencyResponse | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/healthcare")
      .then((response) => response.json())
      .then((result: { cities: City[] }) => {
        setCities(result.cities);
        setCity(result.cities[0]?.name ?? "");
      })
      .catch(() => setError("Emergency directory could not be loaded."));
  }, []);

  useEffect(() => {
    if (!city) return;
    let active = true;
    setLoading(true);
    setError("");
    fetch(`/api/emergency?city=${encodeURIComponent(city)}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Emergency directory could not be loaded.");
        return result as EmergencyResponse;
      })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Emergency directory could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city]);

  const cityData = cities.find((item) => item.name === city);
  const facilities = useMemo(() => {
    const list = data?.facilities ?? [];
    if (!userLocation) return list;
    return list
      .map((facility) => ({
        ...facility,
        distanceKm: distanceBetween(userLocation, [facility.latitude, facility.longitude]),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [data, userLocation]);

  function getLocation() {
    setError("");
    if (!navigator.geolocation) {
      setError("Location access is not available in this browser. You can still search by city.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setUserLocation([coords.latitude, coords.longitude]),
      () => setError("Location permission was not granted. You can still search by city."),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }

  return (
    <AppShell
      title="Emergency care, when every minute matters."
      subtitle="Quickly find listed emergency facilities. If someone may be in immediate danger, call India’s emergency number."
    >
      <section className="mb-5 overflow-hidden rounded-[24px] bg-[#a8453e] p-5 text-white md:p-7">
        <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
          <div className="flex gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15"><Siren size={24} /></span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/75">Immediate emergency?</p>
              <h2 className="mt-1 text-[21px] font-semibold">Call 112 now</h2>
              <p className="mt-1 max-w-[500px] text-[10px] leading-relaxed text-white/80">AarogyaPath is not an emergency service. Do not wait for this directory if someone needs urgent medical help.</p>
            </div>
          </div>
          <a href="tel:112" className="inline-flex min-w-[170px] items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-[13px] font-bold text-[#a8453e] shadow-sm hover:bg-[#fff5f3]"><Phone size={17} /> Call 112</a>
        </div>
      </section>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-card">
        <label className="min-w-[220px] flex-1 text-[10px] font-semibold text-[#566760]">
          Search city
          <select value={city} onChange={(event) => setCity(event.target.value)} className="mt-1.5 w-full max-w-[420px] rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] font-medium text-ink outline-none focus:border-forest">
            {cities.map((item) => <option key={item.name} value={item.name}>{item.name} · {item.tier}</option>)}
          </select>
        </label>
        <button onClick={getLocation} className="inline-flex items-center gap-2 rounded-xl border border-[#dce7df] px-3 py-2.5 text-[10px] font-semibold text-forest hover:bg-[#f4f8f5]"><LocateFixed size={14} /> {userLocation ? "Refresh location" : "Use my location"}</button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-[10px] text-red-700">{error}</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div><h2 className="text-[14px] font-semibold text-ink">Emergency facilities in {city}</h2><p className="mt-1 text-[9px] text-muted">{userLocation ? "Sorted by approximate distance from your device" : "Distances are approximate from city centre"}</p></div>
            <span className="rounded-full bg-[#fff0ed] px-2.5 py-1 text-[9px] font-semibold text-[#a8453e]">{facilities.length} listed</span>
          </div>
          {loading && <div className="mb-3 flex items-center gap-2 text-[11px] text-muted"><LoaderCircle size={14} className="animate-spin" /> Checking directory…</div>}
          <div className="space-y-3">
            {facilities.map((facility) => (
              <article key={facility.id} className="rounded-2xl border border-line bg-white p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff1ee] text-[#b05d4f]"><Ambulance size={17} /></span>
                    <div><h3 className="text-[12px] font-semibold text-ink">{facility.name}</h3><p className="mt-1 text-[9px] text-muted">{facility.category} · {facility.city}</p></div>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-[8px] font-semibold ${facility.availability === "Available" ? "bg-mint text-forest" : "bg-[#fff4e5] text-[#a57537]"}`}>{facility.availability}</span>
                </div>
                <p className="mt-3 flex items-start gap-1.5 text-[9px] text-[#63736c]"><MapPin size={12} className="mt-0.5 shrink-0" /> {facility.address}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {facility.services.map((service) => <span key={service} className="rounded-full bg-[#f3f6f4] px-2 py-1 text-[8px] text-[#62736c]">{service}</span>)}
                  <span className="ml-auto flex items-center gap-1 text-[9px] font-semibold text-[#a8453e]"><MapPin size={11} /> {facility.distanceKm.toFixed(1)} km</span>
                </div>
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${facility.latitude},${facility.longitude}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[9px] font-semibold text-forest">Directions <ArrowUpRight size={12} /></a>
              </article>
            ))}
            {!loading && facilities.length === 0 && <div className="rounded-2xl border border-dashed border-[#d4dfd8] bg-white p-8 text-center"><p className="text-[12px] font-semibold text-ink">No emergency facilities listed for {city}</p><p className="mt-1 text-[10px] text-muted">Call 112 for emergency assistance and check nearby district listings.</p></div>}
          </div>
        </section>

        <aside>
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink"><MapPin size={15} className="text-forest" /> Facility map</div>
          {cityData && <div className="overflow-hidden rounded-2xl border border-line bg-white p-1 shadow-card"><FacilityMap facilities={facilities} center={[cityData.latitude, cityData.longitude]} userLocation={userLocation} /></div>}
          <div className="mt-4 flex gap-2 rounded-2xl border border-[#f1e4d7] bg-[#fffaf4] p-4">
            <AlertTriangle size={14} className="mt-0.5 shrink-0 text-[#b77d48]" />
            <p className="text-[9px] leading-relaxed text-[#806d5d]">{data?.note ?? "Synthetic directory data. Call 112 for urgent help and verify facility status directly before travel."}</p>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

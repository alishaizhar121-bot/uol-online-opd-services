"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck,
  Clock,
  MapPin,
  PhoneCall,
  Search,
  ShieldPlus,
  Users,
  Video,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { DEPARTMENTS, DepartmentInfo } from "@/lib/departments";

interface DepartmentWithCount extends DepartmentInfo {
  doctorCount: number;
}

export default function HomePage() {
  const { lang, t, isRtl } = useLanguage();
  const router = useRouter();
  const [departments, setDepartments] = useState<DepartmentWithCount[]>(
    DEPARTMENTS.map((d) => ({ ...d, doctorCount: 0 }))
  );
  const [totalDoctors, setTotalDoctors] = useState<number>(95);
  const [lookupId, setLookupId] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    fetch("/api/departments")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.departments)) {
          setDepartments(data.departments);
          const sum = data.departments.reduce(
            (acc: number, item: DepartmentWithCount) => acc + (item.doctorCount || 0),
            0
          );
          setTotalDoctors(sum);
        }
      })
      .catch(() => {});
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupId.trim();
    if (!cleaned) return;
    setLookupError("");
    setChecking(true);
    try {
      const res = await fetch(`/api/appointments/${encodeURIComponent(cleaned)}`);
      if (!res.ok) {
        setLookupError(t.heroCheckNotFound);
      } else {
        const data = await res.json();
        router.push(`/confirmation/${encodeURIComponent(data.appointment.appointment_code)}`);
      }
    } catch {
      setLookupError(t.heroCheckNotFound);
    } finally {
      setChecking(false);
    }
  };

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div>
      {/* Clean Hospital Hero */}
      <section className="border-b border-emerald-200 bg-emerald-800 text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-900 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-emerald-50 border border-emerald-700">
                <MapPin className="h-4 w-4 text-emerald-300 shrink-0" />
                <span>{t.heroBadge}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
                {t.heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-emerald-50 max-w-2xl leading-relaxed">
                {t.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/book"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm sm:text-base font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-50"
                >
                  <CalendarCheck className="h-5 w-5 text-emerald-700" />
                  <span>{t.heroBookBtn}</span>
                  <ArrowIcon className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Quick Slip Lookup Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-sm border border-emerald-200">
                <div className="flex items-center gap-2.5 text-emerald-900 font-bold text-base mb-3">
                  <Search className="h-5 w-5 text-emerald-700" />
                  <span>{t.heroCheckLabel}</span>
                </div>
                <form onSubmit={handleLookup} className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={lookupId}
                      onChange={(e) => setLookupId(e.target.value)}
                      placeholder={t.heroCheckPlaceholder}
                      dir="ltr"
                      className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    />
                    <button
                      type="submit"
                      disabled={checking}
                      className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                    >
                      {t.heroCheckBtn}
                    </button>
                  </div>
                  {lookupError && (
                    <p className="text-xs font-medium text-red-600">{lookupError}</p>
                  )}
                </form>

                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
                  <div className="rounded-xl bg-emerald-50 p-2.5 border border-emerald-100">
                    <div className="text-lg font-bold text-emerald-800">
                      {departments.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-600">
                      {t.statDepts}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2.5 border border-emerald-100">
                    <div className="text-lg font-bold text-emerald-800">
                      {totalDoctors}
                    </div>
                    <div className="text-[11px] font-medium text-slate-600">
                      {t.statDoctors}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2.5 border border-emerald-100">
                    <div className="text-lg font-bold text-emerald-800">30m</div>
                    <div className="text-[11px] font-medium text-slate-600">
                      {t.statSlotDuration}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Consultation Modes & Emergency Strip */}
      <section className="border-b border-emerald-100 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 grid gap-4 md:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-emerald-950">
                {t.inPersonLabel}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{t.inPersonDesc}</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Video className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-emerald-950">
                {t.onlineVideoLabel}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{t.onlineVideoDesc}</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/40 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-red-900">
                {lang === "ur" ? "24/7 ایمرجنسی: 1122" : "24/7 Emergency: Call 1122"}
              </h2>
              <p className="text-xs text-slate-700 mt-0.5">{t.footerEmergency}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Departments Grid */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-1.5">
              <ShieldPlus className="h-4 w-4" />
              <span>{t.hospitalTagline}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {t.departmentsHeading}
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
              {t.departmentsSubheading}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs sm:text-sm font-medium text-emerald-800 border border-emerald-200">
            <Clock className="h-4 w-4 text-emerald-700" />
            <span>{t.statFeeNote}</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => {
            const deptName = lang === "ur" ? dept.nameUr : dept.nameEn;
            const deptDesc = lang === "ur" ? dept.descUr : dept.descEn;
            const deptFloor = lang === "ur" ? dept.floorUr : dept.floorEn;
            const docLabel =
              dept.doctorCount === 1
                ? t.doctorAvailableSingle
                : t.doctorsAvailable;

            return (
              <Link
                key={dept.slug}
                href={`/departments/${dept.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-emerald-600 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 transition group-hover:bg-emerald-700 group-hover:text-white">
                      <DepartmentIcon name={dept.icon} className="h-6 w-6" />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
                      <Users className="h-3.5 w-3.5" />
                      {dept.doctorCount} {docLabel}
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-emerald-800">
                    {deptName}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    {deptDesc}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-medium">
                  <span className="text-slate-500">{deptFloor}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 group-hover:text-emerald-900">
                    {t.viewDoctors}
                    <ArrowIcon className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

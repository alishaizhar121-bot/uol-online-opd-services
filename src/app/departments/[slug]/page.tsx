"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Clock,
  DoorOpen,
  UserRound,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { getDepartmentBySlug } from "@/lib/departments";
import { DAY_LABELS, formatTime12h, Weekday } from "@/lib/i18n";

interface Doctor {
  id: number;
  department: string;
  name_en: string;
  name_ur: string;
  designation: string;
  qualification: string;
  room_number: string;
  opd_days: Weekday[];
  start_time: string;
  end_time: string;
}

export default function DepartmentPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "").toLowerCase();
  const dept = getDepartmentBySlug(slug);
  const { lang, t, isRtl } = useLanguage();

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!dept) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/doctors?department=${encodeURIComponent(dept.slug)}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.doctors)) {
          setDoctors(data.doctors);
        }
      })
      .finally(() => setLoading(false));
  }, [dept]);

  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  if (!dept) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Department Not Found</h1>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <BackArrow className="h-4 w-4" />
          {t.backToDepartments}
        </Link>
      </div>
    );
  }

  const deptName = lang === "ur" ? dept.nameUr : dept.nameEn;
  const deptDesc = lang === "ur" ? dept.descUr : dept.descEn;
  const deptFloor = lang === "ur" ? dept.floorUr : dept.floorEn;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-900 mb-6"
      >
        <BackArrow className="h-4 w-4" />
        <span>{t.backToDepartments}</span>
      </Link>

      {/* Department Header Card */}
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm">
            <DepartmentIcon name={dept.icon} className="h-8 w-8" />
          </div>
          <div className="flex-1">
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              {t.hospitalName} • {deptFloor}
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
              {deptName}
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600">{deptDesc}</p>
          </div>
        </div>
      </div>

      {/* Doctors List */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">{t.deptDoctorsTitle}</h2>
        <span className="text-sm font-medium text-slate-500">
          {doctors.length} {doctors.length === 1 ? t.doctorAvailableSingle : t.doctorsAvailable}
        </span>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-52 animate-pulse rounded-2xl border border-emerald-100 bg-white p-6"
            />
          ))}
        </div>
      ) : doctors.length === 0 ? (
        <div className="rounded-2xl border border-emerald-100 bg-white p-8 text-center text-slate-600">
          {t.noDoctorsInDept}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {doctors.map((doc) => {
            const docName = lang === "ur" && doc.name_ur ? doc.name_ur : doc.name_en;
            return (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <UserRound className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">
                          {docName}
                        </h3>
                        {doc.designation && (
                          <p className="text-xs sm:text-sm font-semibold text-slate-700 mt-0.5">
                            {doc.designation}
                          </p>
                        )}
                        {doc.qualification && (
                          <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-emerald-700 mt-0.5">
                            <Award className="h-3.5 w-3.5 shrink-0" />
                            <span dir="ltr">{doc.qualification}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {doc.room_number && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200 shrink-0">
                        <DoorOpen className="h-3.5 w-3.5" />
                        <span>
                          {t.roomLabel}: <span dir="ltr">{doc.room_number}</span>
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="mt-5 space-y-2.5 rounded-xl bg-slate-50/80 p-3.5 text-sm border border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                        <Calendar className="h-4 w-4 text-emerald-700" />
                        {t.opdDaysLabel}:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {doc.opd_days.map((d) => (
                          <span
                            key={d}
                            className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200"
                          >
                            {lang === "ur" ? DAY_LABELS[d]?.shortUr || d : d}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                        <Clock className="h-4 w-4 text-emerald-700" />
                        {t.opdTimingsLabel}:
                      </span>
                      <span className="text-slate-800 font-medium">
                        {formatTime12h(doc.start_time, lang)} –{" "}
                        {formatTime12h(doc.end_time, lang)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  <Link
                    href={`/book?department=${encodeURIComponent(
                      doc.department
                    )}&doctorId=${doc.id}`}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
                  >
                    <Calendar className="h-4 w-4" />
                    <span>{t.bookWithDoctor}</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

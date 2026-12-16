"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  DoorOpen,
  Lock,
  Stethoscope,
  UserRound,
  Video,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { DEPARTMENTS, getDepartmentBySlug } from "@/lib/departments";
import {
  DAY_LABELS,
  formatSlotRange,
  formatTime12h,
  getTodayLocalDateString,
  getUpcomingDates,
  getWeekdayFromDateString,
  Weekday,
} from "@/lib/i18n";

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

interface SlotItem {
  time: string;
  available: boolean;
}

function BookingContent() {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialDept = searchParams.get("department")?.toLowerCase() || "all";
  const initialDocId = Number(searchParams.get("doctorId")) || 0;

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>(initialDept);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number>(initialDocId);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [isOpdDay, setIsOpdDay] = useState<boolean>(true);
  const [slotsLoading, setSlotsLoading] = useState<boolean>(false);
  const [selectedSlot, setSelectedSlot] = useState<string>("");

  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientCnic, setPatientCnic] = useState("");
  const [reason, setReason] = useState("");
  const [consultationType, setConsultationType] = useState<
    "in_person" | "online_video"
  >("in_person");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const upcomingDates = useMemo(() => getUpcomingDates(14), []);
  const todayStr = useMemo(() => getTodayLocalDateString(), []);

  useEffect(() => {
    fetch("/api/doctors")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.doctors)) {
          setDoctors(data.doctors);
          if (initialDocId > 0) {
            const matched = data.doctors.find(
              (d: Doctor) => d.id === initialDocId
            );
            if (matched) {
              setSelectedDept(matched.department);
              setSelectedDoctorId(matched.id);
            }
          }
        }
      })
      .catch(() => {});
  }, [initialDocId]);

  const filteredDoctors = useMemo(() => {
    if (selectedDept === "all") return doctors;
    return doctors.filter((d) => d.department === selectedDept);
  }, [doctors, selectedDept]);

  const activeDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) || null,
    [doctors, selectedDoctorId]
  );

  // Auto-select first doctor in filtered list if current selection isn't in it
  useEffect(() => {
    if (filteredDoctors.length === 0) return;
    const stillValid = filteredDoctors.some((d) => d.id === selectedDoctorId);
    if (!stillValid) {
      setSelectedDoctorId(filteredDoctors[0].id);
    }
  }, [filteredDoctors, selectedDoctorId]);

  // Auto-pick the nearest upcoming OPD date whenever doctor changes
  useEffect(() => {
    if (!activeDoctor) return;
    const currentWeekday = selectedDate
      ? getWeekdayFromDateString(selectedDate)
      : null;
    if (
      selectedDate &&
      selectedDate >= todayStr &&
      currentWeekday &&
      activeDoctor.opd_days.includes(currentWeekday)
    ) {
      return;
    }
    const nextOpd = upcomingDates.find((d) =>
      activeDoctor.opd_days.includes(d.weekday)
    );
    if (nextOpd) {
      setSelectedDate(nextOpd.date);
      setSelectedSlot("");
    }
  }, [activeDoctor, upcomingDates, selectedDate, todayStr]);

  const loadSlots = useCallback(async (docId: number, dateStr: string) => {
    if (!docId || !dateStr) {
      setSlots([]);
      return;
    }
    setSlotsLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(
        `/api/slots?doctorId=${docId}&date=${encodeURIComponent(dateStr)}`
      );
      const data = await res.json();
      if (res.ok) {
        setIsOpdDay(Boolean(data.isOpdDay));
        setSlots(Array.isArray(data.slots) ? data.slots : []);
        setSelectedSlot((prev) => {
          const stillAvail = (data.slots || []).some(
            (s: SlotItem) => s.time === prev && s.available
          );
          return stillAvail ? prev : "";
        });
      }
    } catch {
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDoctorId && selectedDate) {
      loadSlots(selectedDoctorId, selectedDate);
    }
  }, [selectedDoctorId, selectedDate, loadSlots]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!selectedDoctorId || !selectedDate || !selectedSlot) {
      setErrorMsg(
        lang === "ur"
          ? "براہ کرم ڈاکٹر، تاریخ اور 30 منٹ کا ٹائم سلاٹ منتخب کریں۔"
          : "Please select a doctor, OPD date, and an available 30-minute slot."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: selectedDoctorId,
          appointmentDate: selectedDate,
          slotTime: selectedSlot,
          patientName,
          patientPhone,
          patientCnic,
          reason,
          consultationType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Booking failed. Please try again.");
        if (res.status === 409) {
          loadSlots(selectedDoctorId, selectedDate);
        }
        return;
      }
      router.push(
        `/confirmation/${encodeURIComponent(data.appointment.appointment_code)}`
      );
    } catch {
      setErrorMsg("Network error while booking appointment.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedWeekday = selectedDate
    ? getWeekdayFromDateString(selectedDate)
    : null;
  const activeDeptInfo = activeDoctor
    ? getDepartmentBySlug(activeDoctor.department)
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          {t.bookingTitle}
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600">
          {t.bookingSubtitle}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-6">
          {/* Step 1: Department & Doctor */}
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm">
            <h2 className="text-base sm:text-lg font-bold text-emerald-900 mb-4 flex items-center gap-2">
              <Stethoscope className="h-5 w-5 text-emerald-700" />
              <span>{t.step1Title}</span>
            </h2>

            <div className="mb-5">
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                {t.consultationTypeLabel}
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setConsultationType("in_person")}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-start transition cursor-pointer ${
                    consultationType === "in_person"
                      ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700"
                      : "border-slate-200 bg-white hover:border-emerald-400"
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      consultationType === "in_person"
                        ? "bg-emerald-700 text-white"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {t.inPersonLabel}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {t.inPersonDesc}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setConsultationType("online_video")}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-start transition cursor-pointer ${
                    consultationType === "online_video"
                      ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700"
                      : "border-slate-200 bg-white hover:border-emerald-400"
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      consultationType === "online_video"
                        ? "bg-emerald-700 text-white"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    <Video className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {t.onlineVideoLabel}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {t.onlineVideoDesc}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.selectDepartment}
                </label>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                >
                  <option value="all">{t.allDepartments}</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {lang === "ur" ? d.nameUr : d.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.selectDoctor}
                </label>
                <select
                  value={selectedDoctorId || ""}
                  onChange={(e) => {
                    setSelectedDoctorId(Number(e.target.value));
                    setSelectedSlot("");
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                >
                  {filteredDoctors.map((doc) => {
                    const name =
                      lang === "ur" && doc.name_ur ? doc.name_ur : doc.name_en;
                    return (
                      <option key={doc.id} value={doc.id}>
                        {doc.room_number ? `${name} (${doc.room_number})` : name}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {activeDoctor && (
              <div className="mt-4 rounded-xl bg-emerald-50/80 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-700 border border-emerald-200">
                    <UserRound className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-bold text-emerald-950">
                      {lang === "ur" && activeDoctor.name_ur
                        ? activeDoctor.name_ur
                        : activeDoctor.name_en}
                    </div>
                    {activeDoctor.designation && (
                      <div className="text-xs font-medium text-slate-700">
                        {activeDoctor.designation}
                      </div>
                    )}
                    {activeDoctor.qualification && (
                      <div className="text-xs text-emerald-800" dir="ltr">
                        {activeDoctor.qualification}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  {activeDoctor.room_number && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-emerald-800 border border-emerald-200">
                      <DoorOpen className="h-3.5 w-3.5" />
                      <span dir="ltr">{activeDoctor.room_number}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-emerald-800 border border-emerald-200">
                    <Clock className="h-3.5 w-3.5" />
                    {formatTime12h(activeDoctor.start_time, lang)} –{" "}
                    {formatTime12h(activeDoctor.end_time, lang)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Date Selection */}
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm">
            <h2 className="text-base sm:text-lg font-bold text-emerald-900 mb-4 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-emerald-700" />
              <span>{t.step2Title}</span>
            </h2>

            <div className="mb-2 text-xs font-semibold text-slate-600">
              {t.quickDatesLabel}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 mb-4">
              {upcomingDates.map((item) => {
                const isDocDay = activeDoctor?.opd_days.includes(item.weekday);
                const isSelected = selectedDate === item.date;
                return (
                  <button
                    key={item.date}
                    type="button"
                    onClick={() => {
                      setSelectedDate(item.date);
                      setSelectedSlot("");
                    }}
                    className={`rounded-xl border px-2 py-2 text-center text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? "border-emerald-700 bg-emerald-700 text-white shadow-sm"
                        : isDocDay
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-500"
                        : "border-slate-200 bg-slate-50 text-slate-400 hover:bg-slate-100"
                    }`}
                  >
                    <div>{lang === "ur" ? item.labelUr : item.labelEn}</div>
                    <div className="mt-0.5 text-[10px] opacity-80" dir="ltr">
                      {item.date.slice(5)}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">
                {t.customDateLabel}:
              </label>
              <input
                type="date"
                min={todayStr}
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedSlot("");
                }}
                dir="ltr"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            {activeDoctor && selectedDate && !isOpdDay && selectedWeekday && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 flex items-start gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-medium">
                    {t.nonOpdDayNotice
                      .replace(
                        "{name}",
                        lang === "ur" && activeDoctor.name_ur
                          ? activeDoctor.name_ur
                          : activeDoctor.name_en
                      )
                      .replace(
                        "{day}",
                        lang === "ur"
                          ? DAY_LABELS[selectedWeekday].ur
                          : DAY_LABELS[selectedWeekday].en
                      )}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {activeDoctor.opd_days.map((d) => (
                      <span
                        key={d}
                        className="rounded bg-white px-2 py-0.5 text-xs font-semibold text-amber-900 border border-amber-200"
                      >
                        {lang === "ur" ? DAY_LABELS[d].ur : DAY_LABELS[d].en}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 3: 30-Minute Time Slots */}
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm">
            <h2 className="text-base sm:text-lg font-bold text-emerald-900 mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5 text-emerald-700" />
              <span>{t.step3Title}</span>
            </h2>

            {slotsLoading ? (
              <div className="py-6 text-center text-sm text-slate-500">
                {t.loadingSlots}
              </div>
            ) : !isOpdDay || !selectedDate || !activeDoctor ? (
              <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                {t.selectDateAndDoctorFirst}
              </div>
            ) : slots.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                {t.noSlotsAvailable}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {slots.map((slot) => {
                  const active = selectedSlot === slot.time;
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelectedSlot(slot.time)}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs sm:text-sm font-semibold transition ${
                        !slot.available
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through"
                          : active
                          ? "cursor-pointer border-emerald-700 bg-emerald-700 text-white shadow-sm ring-2 ring-emerald-700/20"
                          : "cursor-pointer border-emerald-200 bg-emerald-50/40 text-slate-800 hover:border-emerald-500 hover:bg-emerald-50"
                      }`}
                    >
                      <span>{formatSlotRange(slot.time, lang)}</span>
                      {slot.available ? (
                        <span
                          className={`ms-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {t.slotAvailable}
                        </span>
                      ) : (
                        <span className="ms-2 inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600 no-underline">
                          <Lock className="h-3 w-3" />
                          {t.slotBooked}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 4: Patient Details */}
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm">
            <h2 className="text-base sm:text-lg font-bold text-emerald-900 mb-4 flex items-center gap-2">
              <UserRound className="h-5 w-5 text-emerald-700" />
              <span>{t.step4Title}</span>
            </h2>

            <div className="mb-5">
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                {t.consultationTypeLabel}
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setConsultationType("in_person")}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-start transition cursor-pointer ${
                    consultationType === "in_person"
                      ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700"
                      : "border-slate-200 bg-white hover:border-emerald-400"
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      consultationType === "in_person"
                        ? "bg-emerald-700 text-white"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {t.inPersonLabel}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {t.inPersonDesc}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setConsultationType("online_video")}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-start transition cursor-pointer ${
                    consultationType === "online_video"
                      ? "border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700"
                      : "border-slate-200 bg-white hover:border-emerald-400"
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      consultationType === "online_video"
                        ? "bg-emerald-700 text-white"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    <Video className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {t.onlineVideoLabel}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {t.onlineVideoDesc}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.patientName}{" "}
                  <span className="text-red-600 text-xs">({t.requiredField})</span>
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder={t.patientNamePlaceholder}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.patientPhone}{" "}
                  <span className="text-red-600 text-xs">({t.requiredField})</span>
                </label>
                <input
                  type="tel"
                  required
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder={t.patientPhonePlaceholder}
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.patientCnic}{" "}
                  <span className="text-slate-400 text-xs">({t.optionalField})</span>
                </label>
                <input
                  type="text"
                  value={patientCnic}
                  onChange={(e) => setPatientCnic(e.target.value)}
                  placeholder={t.patientCnicPlaceholder}
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.visitReason}{" "}
                  <span className="text-red-600 text-xs">({t.requiredField})</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t.visitReasonPlaceholder}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="mt-6">
              <button
                type="submit"
                disabled={submitting || !selectedSlot}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-5 w-5" />
                <span>
                  {submitting ? t.bookingSubmitting : t.confirmBookingBtn}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Summary Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-emerald-900 border-b border-emerald-100 pb-3">
              {t.selectedSummaryTitle}
            </h3>

            <div className="mt-4 space-y-3.5 text-sm">
              <div>
                <div className="text-xs text-slate-500">{t.selectDepartment}</div>
                <div className="font-semibold text-slate-900">
                  {activeDeptInfo
                    ? lang === "ur"
                      ? activeDeptInfo.nameUr
                      : activeDeptInfo.nameEn
                    : "—"}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">{t.selectDoctor}</div>
                <div className="font-semibold text-slate-900">
                  {activeDoctor
                    ? lang === "ur" && activeDoctor.name_ur
                      ? activeDoctor.name_ur
                      : activeDoctor.name_en
                    : "—"}
                </div>
                {activeDoctor && activeDoctor.designation && (
                  <div className="text-xs text-slate-600 mt-0.5">
                    {activeDoctor.designation}
                  </div>
                )}
                {activeDoctor && activeDoctor.qualification && (
                  <div className="text-xs text-emerald-700 mt-0.5" dir="ltr">
                    {activeDoctor.qualification}
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs text-slate-500">
                  {t.consultationTypeLabel}
                </div>
                <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 mt-0.5">
                  {consultationType === "online_video" ? (
                    <>
                      <Video className="h-3.5 w-3.5" />
                      <span>{t.onlineVideoLabel}</span>
                    </>
                  ) : (
                    <>
                      <Building2 className="h-3.5 w-3.5" />
                      <span>{t.inPersonLabel}</span>
                    </>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">{t.roomLabel}</div>
                <div className="font-semibold text-slate-900" dir="ltr">
                  {activeDoctor?.room_number || "—"}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">{t.dateLabel}</div>
                <div className="font-semibold text-slate-900" dir="ltr">
                  {selectedDate || "—"}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">{t.timeSlotLabel}</div>
                <div className="font-bold text-emerald-700">
                  {selectedSlot ? formatSlotRange(selectedSlot, lang) : "—"}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-slate-500">
          Loading booking portal...
        </div>
      }
    >
      <BookingContent />
    </Suspense>
  );
}

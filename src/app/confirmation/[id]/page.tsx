"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  DoorOpen,
  Home,
  Printer,
  Stethoscope,
  UserRound,
  Video,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { JitsiMeetPanel } from "@/components/JitsiMeetPanel";
import { getDepartmentBySlug } from "@/lib/departments";
import { formatSlotRange, getVideoSessionWindow } from "@/lib/i18n";

interface AppointmentDetail {
  id: number;
  appointment_code: string;
  doctor_id: number;
  department: string;
  appointment_date: string;
  slot_time: string;
  patient_name: string;
  patient_phone: string;
  patient_cnic: string | null;
  reason: string;
  consultation_type: "in_person" | "online_video";
  video_room_id: string | null;
  status: "confirmed" | "completed" | "cancelled";
  doctor_name_en: string;
  doctor_name_ur: string;
  doctor_qualification: string;
  doctor_room: string;
}

export default function ConfirmationPage() {
  const params = useParams<{ id: string }>();
  const code = String(params?.id || "");
  const { lang, t } = useLanguage();

  const [appointment, setAppointment] = useState<AppointmentDetail | null>(null);
  const [videoTestMode, setVideoTestMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [videoOpen, setVideoOpen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!code) {
      setLoading(false);
      setNotFound(true);
      return;
    }
    fetch(`/api/appointments/${encodeURIComponent(code)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then((data) => {
        setAppointment(data.appointment);
        setVideoTestMode(Boolean(data.videoTestMode));
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [code]);

  const handleToggleVideo = async () => {
    if (!appointment) return;
    const nextOpen = !videoOpen;
    setVideoOpen(nextOpen);
    try {
      await fetch(
        `/api/appointments/${encodeURIComponent(appointment.appointment_code)}/join`,
        { method: nextOpen ? "POST" : "DELETE" }
      );
    } catch {
      // ignore tracking error while opening video
    }
  };

  const videoWindow = useMemo(() => {
    if (
      !appointment ||
      appointment.consultation_type !== "online_video" ||
      !appointment.video_room_id
    ) {
      return null;
    }
    return getVideoSessionWindow(
      appointment.appointment_date,
      appointment.slot_time,
      nowMs
    );
  }, [appointment, nowMs]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-500">
        Loading appointment slip...
      </div>
    );
  }

  if (notFound || !appointment) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            {t.heroCheckNotFound}
          </h1>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Home className="h-4 w-4" />
            <span>{t.backHome}</span>
          </Link>
        </div>
      </div>
    );
  }

  const deptInfo = getDepartmentBySlug(appointment.department);
  const deptName = deptInfo
    ? lang === "ur"
      ? deptInfo.nameUr
      : deptInfo.nameEn
    : appointment.department;
  const docName =
    lang === "ur" && appointment.doctor_name_ur
      ? appointment.doctor_name_ur
      : appointment.doctor_name_en;

  const statusText =
    appointment.status === "cancelled"
      ? t.statusCancelled
      : appointment.status === "completed"
      ? t.statusCompleted
      : t.statusConfirmed;

  const statusBadgeColor =
    appointment.status === "cancelled"
      ? "bg-red-100 text-red-800 border-red-200"
      : appointment.status === "completed"
      ? "bg-blue-100 text-blue-800 border-blue-200"
      : "bg-emerald-100 text-emerald-800 border-emerald-200";

  const isVideo = appointment.consultation_type === "online_video";
  const canJoinVideo =
    isVideo &&
    Boolean(appointment.video_room_id) &&
    appointment.status !== "cancelled" &&
    (videoTestMode || videoWindow?.status === "open");

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <div className="rounded-2xl border border-emerald-200 bg-white shadow-sm overflow-hidden print:shadow-none">
        {/* Hospital Slip Header */}
        <div className="border-b border-emerald-900/10 bg-emerald-800 px-6 py-7 text-white text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-emerald-800">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
            {t.brandName} — {t.hospitalName}
          </div>
          <div className="mt-1 text-xs font-semibold text-emerald-200">
            {t.confirmPageBadge}
          </div>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold">
            {t.confirmPageTitle}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-emerald-50 max-w-xl mx-auto">
            {t.confirmPageSubtitle}
          </p>
        </div>

        {/* Appointment ID Banner */}
        <div className="border-b border-emerald-100 bg-emerald-50 px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              {t.appointmentIdLabel}
            </div>
            <div
              className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-wider text-emerald-950"
              dir="ltr"
            >
              {appointment.appointment_code}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-900">
              {isVideo ? (
                <>
                  <Video className="h-3.5 w-3.5 text-emerald-700" />
                  <span>{t.onlineVideoLabel}</span>
                </>
              ) : (
                <>
                  <Building2 className="h-3.5 w-3.5 text-emerald-700" />
                  <span>{t.inPersonLabel}</span>
                </>
              )}
            </span>
            <span
              className={`rounded-full border px-3.5 py-1 text-xs font-bold ${statusBadgeColor}`}
            >
              {statusText}
            </span>
          </div>
        </div>

        {/* Online Video Join Bar */}
        {isVideo && appointment.video_room_id && appointment.status !== "cancelled" && (
          <div className="border-b border-emerald-100 bg-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div className="text-xs sm:text-sm">
              <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                <Video className="h-4 w-4 text-emerald-700" />
                <span>
                  {t.videoRoomLabel}:{" "}
                  <span className="font-mono" dir="ltr">
                    {appointment.video_room_id}
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                {videoTestMode
                  ? `${t.videoWindowActive} (${t.videoTestModeActive})`
                  : videoWindow?.status === "open"
                  ? t.videoWindowActive
                  : videoWindow?.status === "ended"
                  ? t.videoWindowEnded
                  : t.videoWindowEarly}
              </p>
            </div>

            {canJoinVideo ? (
              <button
                type="button"
                onClick={handleToggleVideo}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-800 cursor-pointer"
              >
                <Video className="h-4 w-4" />
                <span>{videoOpen ? t.videoCloseBtn : t.videoJoinBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400 cursor-not-allowed"
              >
                <Video className="h-4 w-4" />
                <span>{t.videoJoinBtn}</span>
              </button>
            )}
          </div>
        )}

        {/* Slip Details */}
        <div className="p-6 sm:p-8 grid gap-6 sm:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
            <h2 className="text-sm font-bold text-emerald-900 flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <Stethoscope className="h-4 w-4 text-emerald-700" />
              <span>{t.doctorDetailsHeading}</span>
            </h2>
            <div className="space-y-2.5 text-sm">
              <div>
                <div className="text-xs text-slate-500">{t.selectDepartment}</div>
                <div className="font-semibold text-slate-900">{deptName}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.selectDoctor}</div>
                <div className="font-bold text-slate-900">{docName}</div>
                {appointment.doctor_qualification && (
                  <div className="text-xs text-emerald-700" dir="ltr">
                    {appointment.doctor_qualification}
                  </div>
                )}
              </div>
              {appointment.doctor_room && (
                <div className="flex items-center gap-2 pt-1">
                  <DoorOpen className="h-4 w-4 text-emerald-700" />
                  <span className="text-slate-600">{t.roomLabel}:</span>
                  <span className="font-bold text-slate-900" dir="ltr">
                    {appointment.doctor_room}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-emerald-700" />
                <span className="text-slate-600">{t.dateLabel}:</span>
                <span className="font-bold text-slate-900" dir="ltr">
                  {appointment.appointment_date}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-700" />
                <span className="text-slate-600">{t.timeSlotLabel}:</span>
                <span className="font-bold text-emerald-800">
                  {formatSlotRange(appointment.slot_time, lang)}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
            <h2 className="text-sm font-bold text-emerald-900 flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <UserRound className="h-4 w-4 text-emerald-700" />
              <span>{t.patientDetailsHeading}</span>
            </h2>
            <div className="space-y-2.5 text-sm">
              <div>
                <div className="text-xs text-slate-500">{t.patientName}</div>
                <div className="font-bold text-slate-900">
                  {appointment.patient_name}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t.patientPhone}</div>
                <div className="font-semibold text-slate-900" dir="ltr">
                  {appointment.patient_phone}
                </div>
              </div>
              {appointment.patient_cnic && (
                <div>
                  <div className="text-xs text-slate-500">{t.patientCnic}</div>
                  <div className="font-semibold text-slate-900" dir="ltr">
                    {appointment.patient_cnic}
                  </div>
                </div>
              )}
              <div>
                <div className="text-xs text-slate-500">{t.visitReason}</div>
                <div className="font-medium text-slate-800">
                  {appointment.reason}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>{t.printSlip}</span>
          </button>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/book"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              {t.bookAnother}
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Home className="h-4 w-4" />
              <span>{t.backHome}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Embedded Jitsi Meet Video Consultation */}
      {videoOpen && canJoinVideo && appointment.video_room_id && (
        <JitsiMeetPanel
          roomId={appointment.video_room_id}
          displayName={appointment.patient_name}
          title={`${t.onlineVideoLabel} — ${docName}`}
          subtitle={`${appointment.appointment_code} • ${appointment.appointment_date} • ${formatSlotRange(
            appointment.slot_time,
            lang
          )}`}
          onClose={handleToggleVideo}
          closeLabel={t.videoCloseBtn}
        />
      )}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  Building2,
  CalendarCheck,
  Check,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { JitsiMeetPanel } from "@/components/JitsiMeetPanel";
import { playHospitalRingtone, sendBrowserNotification } from "@/lib/admin-alerts";
import { DEPARTMENTS, getDepartmentBySlug } from "@/lib/departments";
import {
  DAY_LABELS,
  formatSlotRange,
  formatTime12h,
  getTodayLocalDateString,
  getVideoSessionWindow,
  OPD_DAY_OPTIONS,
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
  active: number;
}

interface AppointmentItem {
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
  patient_joined_at: string | null;
  status: "confirmed" | "completed" | "cancelled";
  doctor_name_en: string;
  doctor_name_ur: string;
  doctor_room: string;
}

const EMPTY_FORM = {
  department: "general-medicine",
  name_en: "",
  name_ur: "",
  designation: "",
  qualification: "",
  room_number: "",
  opd_days: ["Mon", "Wed", "Fri"] as Weekday[],
  start_time: "08:00",
  end_time: "14:00",
};

export default function AdminPage() {
  const { lang, t } = useLanguage();

  // Auth state
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<"doctors" | "appointments" | "online_sessions">(
    "online_sessions"
  );
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [onlineSourceAppts, setOnlineSourceAppts] = useState<AppointmentItem[]>([]);
  const [videoTestMode, setVideoTestMode] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [loadingAppts, setLoadingAppts] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Alerts: ringtone & browser notification state
  const [ringtoneMuted, setRingtoneMuted] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>("default");
  const notifiedArrivedRef = useRef<Set<string>>(new Set());
  const notifiedWaitingRef = useRef<Set<string>>(new Set());

  // Active Doctor Jitsi Session
  const [activeVideoAppt, setActiveVideoAppt] =
    useState<AppointmentItem | null>(null);

  // Modal state for Add / Edit Doctor
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Appointment filters
  const [searchQ, setSearchQ] = useState("");
  const [filterDept, setFilterDept] = useState("all");
  const [filterDate, setFilterDate] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    const clock = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    fetch("/api/admin/auth")
      .then((res) => res.json())
      .then((data) => {
        setAuthenticated(Boolean(data.authenticated));
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setAuthChecked(true));
  }, []);

  const fetchDoctors = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const res = await fetch("/api/doctors?all=1");
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.doctors)) {
        setDoctors(data.doctors);
      }
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  const fetchAppointments = useCallback(async () => {
    setLoadingAppts(true);
    try {
      const params = new URLSearchParams();
      if (filterDept !== "all") params.set("department", filterDept);
      if (filterDate) params.set("date", filterDate);
      if (searchQ.trim()) params.set("q", searchQ.trim());
      const res = await fetch(`/api/appointments?${params.toString()}`);
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.appointments)) {
        setAppointments(data.appointments);
      }
      if (typeof data.videoTestMode === "boolean") {
        setVideoTestMode(data.videoTestMode);
      }
    } finally {
      setLoadingAppts(false);
    }
  }, [filterDept, filterDate, searchQ]);

  const fetchOnlineAppointments = useCallback(async () => {
    try {
      const res = await fetch("/api/appointments");
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.appointments)) {
        setOnlineSourceAppts(data.appointments);
      }
      if (typeof data.videoTestMode === "boolean") {
        setVideoTestMode(data.videoTestMode);
      }
    } catch {
      // ignore transient polling failure
    }
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    fetchDoctors();
  }, [authenticated, fetchDoctors]);

  useEffect(() => {
    if (!authenticated) return;
    fetchAppointments();
  }, [authenticated, fetchAppointments]);

  // Poll all online video appointments every 10 seconds
  useEffect(() => {
    if (!authenticated) return;
    fetchOnlineAppointments();
    const timer = window.setInterval(() => {
      fetchOnlineAppointments();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [authenticated, fetchOnlineAppointments]);

  const todayStr = getTodayLocalDateString();

  const upcomingOnlineSessions = useMemo(() => {
    return onlineSourceAppts
      .filter((a) => {
        if (a.consultation_type !== "online_video") return false;
        if (a.status === "cancelled" || a.status === "completed") return false;
        if (videoTestMode) return true;
        return a.appointment_date >= todayStr;
      })
      .sort((a, b) => {
        const keyA = `${a.appointment_date} ${a.slot_time}`;
        const keyB = `${b.appointment_date} ${b.slot_time}`;
        return keyA.localeCompare(keyB);
      });
  }, [onlineSourceAppts, todayStr, videoTestMode]);

  const sessionStates = useMemo(() => {
    return upcomingOnlineSessions.map((appt) => {
      const win = getVideoSessionWindow(
        appt.appointment_date,
        appt.slot_time,
        nowMs
      );
      const isArrived =
        appt.status === "confirmed" &&
        Boolean(appt.video_room_id) &&
        (videoTestMode || win?.status === "open");
      const isWaiting =
        appt.status === "confirmed" &&
        Boolean(appt.video_room_id) &&
        Boolean(appt.patient_joined_at);
      return { appt, win, isArrived, isWaiting };
    });
  }, [upcomingOnlineSessions, nowMs, videoTestMode]);

  const arrivedSessions = useMemo(
    () => sessionStates.filter((s) => s.isArrived),
    [sessionStates]
  );

  const waitingSessions = useMemo(
    () => sessionStates.filter((s) => s.isWaiting),
    [sessionStates]
  );

  // Trigger ringtone & browser notification when session arrives or patient starts waiting
  useEffect(() => {
    if (!authenticated) return;
    let shouldRing = false;

    for (const { appt, isArrived, isWaiting } of sessionStates) {
      if (isWaiting && !notifiedWaitingRef.current.has(appt.appointment_code)) {
        notifiedWaitingRef.current.add(appt.appointment_code);
        shouldRing = true;
        sendBrowserNotification(
          `Patient Waiting: ${appt.patient_name}`,
          `${appt.doctor_name_en} • ${appt.appointment_date} ${formatSlotRange(
            appt.slot_time,
            lang
          )}`,
          `waiting-${appt.appointment_code}`
        );
      } else if (!isWaiting) {
        notifiedWaitingRef.current.delete(appt.appointment_code);
      }

      if (isArrived && !notifiedArrivedRef.current.has(appt.appointment_code)) {
        notifiedArrivedRef.current.add(appt.appointment_code);
        shouldRing = true;
        sendBrowserNotification(
          `Online Session Ready: ${appt.patient_name}`,
          `${appt.doctor_name_en} • ${appt.appointment_date} ${formatSlotRange(
            appt.slot_time,
            lang
          )}`,
          `arrived-${appt.appointment_code}`
        );
      } else if (!isArrived) {
        notifiedArrivedRef.current.delete(appt.appointment_code);
      }
    }

    if (shouldRing && !ringtoneMuted && !activeVideoAppt) {
      playHospitalRingtone();
    }
  }, [
    authenticated,
    sessionStates,
    ringtoneMuted,
    activeVideoAppt,
    lang,
  ]);

  // Repeat gentle ringtone every 10s while a session is arrived or patient is waiting (unless muted or joined)
  useEffect(() => {
    if (
      !authenticated ||
      ringtoneMuted ||
      activeVideoAppt ||
      (arrivedSessions.length === 0 && waitingSessions.length === 0)
    ) {
      return;
    }
    const ringTimer = window.setInterval(() => {
      playHospitalRingtone();
    }, 10000);
    return () => window.clearInterval(ringTimer);
  }, [
    authenticated,
    ringtoneMuted,
    activeVideoAppt,
    arrivedSessions.length,
    waitingSessions.length,
  ]);

  const requestNotificationPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Authentication failed.");
        return;
      }
      setPasswordInput("");
      setAuthenticated(true);
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().then(setNotifPermission).catch(() => {});
      }
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setActiveVideoAppt(null);
    setAuthenticated(false);
  };

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (doc: Doctor) => {
    setEditingId(doc.id);
    setForm({
      department: doc.department,
      name_en: doc.name_en,
      name_ur: doc.name_ur,
      designation: doc.designation || "",
      qualification: doc.qualification,
      room_number: doc.room_number,
      opd_days: [...doc.opd_days],
      start_time: doc.start_time,
      end_time: doc.end_time,
    });
    setFormError("");
    setModalOpen(true);
  };

  const toggleDay = (day: Weekday) => {
    setForm((prev) => {
      const exists = prev.opd_days.includes(day);
      const next = exists
        ? prev.opd_days.filter((d) => d !== day)
        : [...prev.opd_days, day];
      return { ...prev, opd_days: next };
    });
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const url = editingId ? `/api/doctors/${editingId}` : "/api/doctors";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to save doctor.");
        return;
      }
      setModalOpen(false);
      await fetchDoctors();
    } catch {
      setFormError("Network error while saving doctor.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDoctor = async (id: number) => {
    const res = await fetch(`/api/doctors/${id}`, { method: "DELETE" });
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    if (res.ok) {
      fetchDoctors();
      fetchAppointments();
      fetchOnlineAppointments();
    }
  };

  const handleUpdateApptStatus = async (
    code: string,
    status: "confirmed" | "completed" | "cancelled"
  ) => {
    const res = await fetch(`/api/appointments/${encodeURIComponent(code)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    if (res.ok) {
      await fetchAppointments();
      await fetchOnlineAppointments();
      if (activeVideoAppt?.appointment_code === code && status !== "confirmed") {
        setActiveVideoAppt((prev) => (prev ? { ...prev, status } : null));
      }
    }
  };

  if (!authChecked) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center text-sm text-slate-500">
        Checking administrator session...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Lock className="h-6 w-6" />
          </div>
          <div className="text-center mb-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {t.hospitalName}
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {t.adminLoginTitle}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
              {t.adminLoginSubtitle}
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t.adminPasswordLabel}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={t.adminPasswordPlaceholder}
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-300 pe-10 ps-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute end-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{loggingIn ? t.adminLoggingIn : t.adminLoginBtn}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            <span>{t.hospitalName}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {t.adminTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{t.adminSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>{t.addDoctorBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.adminLogoutBtn}</span>
          </button>
        </div>
      </div>

      {/* Big Patient Waiting Banner */}
      {waitingSessions.length > 0 && (
        <div className="mb-5 rounded-2xl border-2 border-amber-500 bg-amber-50 p-5 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
                <Bell className="h-6 w-6 animate-bounce" />
              </div>
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-600 px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                  <span>{t.patientWaitingBadge}</span>
                </div>
                <h2 className="mt-1.5 text-lg font-bold text-amber-950">
                  {t.patientWaitingBanner}
                </h2>
                <div className="mt-2 space-y-1.5">
                  {waitingSessions.map(({ appt }) => (
                    <div
                      key={appt.appointment_code}
                      className="flex flex-wrap items-center gap-2 text-sm text-amber-950"
                    >
                      <span className="font-bold">{appt.patient_name}</span>
                      <span>•</span>
                      <span>{appt.doctor_name_en}</span>
                      <span className="text-xs font-semibold text-amber-800" dir="ltr">
                        ({appt.appointment_date} • {formatSlotRange(appt.slot_time, lang)})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {waitingSessions.map(({ appt }) => (
                <button
                  key={appt.appointment_code}
                  type="button"
                  onClick={() => setActiveVideoAppt(appt)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-800 cursor-pointer"
                >
                  <Video className="h-4 w-4" />
                  <span>
                    {t.joinSessionBtn}: {appt.patient_name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Big Arrived / Ready Session Banner */}
      {arrivedSessions.length > 0 && (
        <div className="mb-6 rounded-2xl border-2 border-emerald-600 bg-emerald-800 p-5 text-white shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-800">
                <Video className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    {t.sessionArrivedBanner}
                  </span>
                  {videoTestMode && (
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-50 border border-white/25">
                      {t.videoTestModeActive}
                    </span>
                  )}
                </div>

                <div className="mt-2 space-y-2">
                  {arrivedSessions.map(({ appt, isWaiting }) => (
                    <div
                      key={appt.appointment_code}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-900/70 px-3.5 py-2.5 border border-emerald-700"
                    >
                      <div className="text-sm">
                        <span className="font-bold">{appt.patient_name}</span>
                        <span className="mx-1.5 text-emerald-300">→</span>
                        <span className="font-semibold text-emerald-100">
                          {appt.doctor_name_en}
                        </span>
                        <span className="ms-2 text-xs text-emerald-200" dir="ltr">
                          {appt.appointment_date} • {formatSlotRange(appt.slot_time, lang)}
                        </span>
                        {isWaiting && (
                          <span className="ms-2 inline-block rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                            {t.patientWaitingBadge}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveVideoAppt(appt)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                      >
                        <Video className="h-4 w-4 text-emerald-700" />
                        <span>{t.joinSessionBtn}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
              <button
                type="button"
                onClick={() => setRingtoneMuted((m) => !m)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500 bg-emerald-900 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                {ringtoneMuted ? (
                  <>
                    <VolumeX className="h-4 w-4" />
                    <span>{t.ringtoneMuted}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" />
                    <span>{t.muteRingtone}</span>
                  </>
                )}
              </button>

              {notifPermission === "default" && (
                <button
                  type="button"
                  onClick={requestNotificationPermission}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500 bg-emerald-900 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  <span>{t.enableNotifications}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Doctor Active Video Consultation View */}
      {activeVideoAppt && activeVideoAppt.video_room_id && (
        <div className="mb-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm">
            <div>
              <span className="font-bold text-emerald-950">
                {t.activeVideoSessionTitle}: {activeVideoAppt.patient_name}
              </span>
              <span className="ms-2 text-xs text-emerald-800" dir="ltr">
                ({activeVideoAppt.appointment_code} • {activeVideoAppt.appointment_date}{" "}
                {formatSlotRange(activeVideoAppt.slot_time, lang)})
              </span>
              <div className="text-xs text-slate-700 mt-0.5">
                {t.visitReason}: {activeVideoAppt.reason}
              </div>
            </div>
            {activeVideoAppt.status === "confirmed" && (
              <button
                type="button"
                onClick={() =>
                  handleUpdateApptStatus(
                    activeVideoAppt.appointment_code,
                    "completed"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{t.markCompleted}</span>
              </button>
            )}
          </div>

          <JitsiMeetPanel
            roomId={activeVideoAppt.video_room_id}
            displayName={activeVideoAppt.doctor_name_en}
            title={`${t.activeVideoSessionTitle} — ${activeVideoAppt.doctor_name_en}`}
            subtitle={`${activeVideoAppt.appointment_code} • Room: ${activeVideoAppt.video_room_id}`}
            onClose={() => setActiveVideoAppt(null)}
            closeLabel={t.endVideoSession}
          />
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-emerald-200 mb-6">
        <button
          type="button"
          onClick={() => setTab("online_sessions")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
            tab === "online_sessions"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Video className="h-4 w-4" />
          <span>
            {t.tabOnlineSessions} ({upcomingOnlineSessions.length})
          </span>
          {(arrivedSessions.length > 0 || waitingSessions.length > 0) && (
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab("doctors")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
            tab === "doctors"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>
            {t.tabDoctors} ({doctors.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab("appointments")}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
            tab === "appointments"
              ? "border-emerald-700 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <CalendarCheck className="h-4 w-4" />
          <span>
            {t.tabAppointments} ({appointments.length})
          </span>
        </button>
      </div>

      {/* Online Sessions Tab */}
      {tab === "online_sessions" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-700">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                <RefreshCw className="h-4 w-4 text-emerald-700" />
                <span>{t.autoRefreshNote}</span>
              </span>
              {videoTestMode && (
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  {t.videoTestModeActive}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => playHospitalRingtone()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                <span>Test Ringtone</span>
              </button>

              <button
                type="button"
                onClick={() => setRingtoneMuted((m) => !m)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  ringtoneMuted
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                {ringtoneMuted ? (
                  <>
                    <BellOff className="h-3.5 w-3.5" />
                    <span>{t.ringtoneMuted}</span>
                  </>
                ) : (
                  <>
                    <Bell className="h-3.5 w-3.5" />
                    <span>{t.muteRingtone}</span>
                  </>
                )}
              </button>

              {notifPermission !== "granted" && notifPermission !== "denied" && (
                <button
                  type="button"
                  onClick={requestNotificationPermission}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>{t.enableNotifications}</span>
                </button>
              )}
            </div>
          </div>

          {sessionStates.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {t.noOnlineSessions}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-sm text-left">
                <thead className="bg-emerald-50 text-xs uppercase text-emerald-900 border-b border-emerald-200">
                  <tr>
                    <th className="px-4 py-3 font-bold">{t.appointmentIdLabel}</th>
                    <th className="px-4 py-3 font-bold">{t.patientName}</th>
                    <th className="px-4 py-3 font-bold">{t.selectDoctor}</th>
                    <th className="px-4 py-3 font-bold">{t.dateLabel}</th>
                    <th className="px-4 py-3 font-bold">{t.timeSlotLabel}</th>
                    <th className="px-4 py-3 font-bold">{t.statusLabel}</th>
                    <th className="px-4 py-3 font-bold text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessionStates.map(({ appt, isArrived, isWaiting }) => {
                    const dept = getDepartmentBySlug(appt.department);
                    const deptName = dept
                      ? lang === "ur"
                        ? dept.nameUr
                        : dept.nameEn
                      : appt.department;

                    return (
                      <tr
                        key={appt.id}
                        className={
                          isWaiting
                            ? "bg-amber-50/70"
                            : isArrived
                            ? "bg-emerald-50/50"
                            : "hover:bg-slate-50"
                        }
                      >
                        <td className="px-4 py-3 font-bold text-emerald-800 whitespace-nowrap">
                          <Link
                            href={`/confirmation/${encodeURIComponent(
                              appt.appointment_code
                            )}`}
                            className="hover:underline"
                            dir="ltr"
                          >
                            {appt.appointment_code}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {appt.patient_name}
                          </div>
                          <div className="text-xs text-slate-500" dir="ltr">
                            {appt.patient_phone}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {appt.doctor_name_en}
                          </div>
                          <div className="text-xs text-slate-500">{deptName}</div>
                        </td>
                        <td
                          className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap"
                          dir="ltr"
                        >
                          {appt.appointment_date}
                        </td>
                        <td className="px-4 py-3 font-medium text-emerald-800 whitespace-nowrap">
                          {formatSlotRange(appt.slot_time, lang)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-wrap gap-1.5">
                            {isWaiting && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                                <Bell className="h-3 w-3" />
                                <span>{t.patientWaitingBadge}</span>
                              </span>
                            )}
                            {isArrived ? (
                              <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                                {t.sessionArrivedBanner}
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                                {t.statusConfirmed}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-end">
                          <div className="inline-flex items-center gap-1.5">
                            {appt.video_room_id && (
                              <button
                                type="button"
                                onClick={() => setActiveVideoAppt(appt)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                <Video className="h-3.5 w-3.5" />
                                <span>{t.joinSessionBtn}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateApptStatus(
                                  appt.appointment_code,
                                  "completed"
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              {t.markCompleted}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Doctors Tab */}
      {tab === "doctors" && (
        <div className="space-y-4">
          {loadingDocs ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading doctors...
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {doctors.map((doc) => {
                const dept = getDepartmentBySlug(doc.department);
                const deptName = dept
                  ? lang === "ur"
                    ? dept.nameUr
                    : dept.nameEn
                  : doc.department;
                const docName =
                  lang === "ur" && doc.name_ur ? doc.name_ur : doc.name_en;

                return (
                  <div
                    key={doc.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200 mb-2">
                            {deptName}
                          </span>
                          <h3 className="text-base font-bold text-slate-900">
                            {docName}
                          </h3>
                          {doc.designation && (
                            <p className="text-xs font-medium text-slate-700">
                              {doc.designation}
                            </p>
                          )}
                          {doc.qualification && (
                            <p className="text-xs text-slate-500" dir="ltr">
                              {doc.qualification}
                            </p>
                          )}
                        </div>

                        {doc.room_number && (
                          <span
                            className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700"
                            dir="ltr"
                          >
                            {t.roomLabel}: {doc.room_number}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs border border-slate-100">
                        <div className="flex flex-wrap gap-1">
                          {doc.opd_days.map((d) => (
                            <span
                              key={d}
                              className="rounded bg-white px-2 py-0.5 font-semibold text-emerald-800 border border-emerald-200"
                            >
                              {lang === "ur" ? DAY_LABELS[d]?.shortUr || d : d}
                            </span>
                          ))}
                        </div>
                        <div className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Clock className="h-3.5 w-3.5 text-emerald-700" />
                          <span>
                            {formatTime12h(doc.start_time, lang)} –{" "}
                            {formatTime12h(doc.end_time, lang)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => openEditModal(doc)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{t.editDoctorBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoctor(doc.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t.deleteDoctorBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Appointments Tab */}
      {tab === "appointments" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2 relative">
              <Search className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder={t.searchAppointmentsPlaceholder}
                className="w-full rounded-xl border border-slate-300 ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="all">
                {t.filterByDept}: {t.allDepartments}
              </option>
              {DEPARTMENTS.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {lang === "ur" ? d.nameUr : d.nameEn}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                dir="ltr"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
              {(searchQ || filterDept !== "all" || filterDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQ("");
                    setFilterDept("all");
                    setFilterDate("");
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  {t.clearFilters}
                </button>
              )}
            </div>
          </div>

          {loadingAppts ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading appointments...
            </div>
          ) : appointments.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {t.noAppointmentsFound}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-sm text-left">
                <thead className="bg-emerald-50 text-xs uppercase text-emerald-900 border-b border-emerald-200">
                  <tr>
                    <th className="px-4 py-3 font-bold">{t.appointmentIdLabel}</th>
                    <th className="px-4 py-3 font-bold">{t.patientName}</th>
                    <th className="px-4 py-3 font-bold">{t.selectDoctor}</th>
                    <th className="px-4 py-3 font-bold">{t.dateLabel}</th>
                    <th className="px-4 py-3 font-bold">{t.timeSlotLabel}</th>
                    <th className="px-4 py-3 font-bold">{t.consultationTypeLabel}</th>
                    <th className="px-4 py-3 font-bold">{t.statusLabel}</th>
                    <th className="px-4 py-3 font-bold text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((appt) => {
                    const dept = getDepartmentBySlug(appt.department);
                    const deptName = dept
                      ? lang === "ur"
                        ? dept.nameUr
                        : dept.nameEn
                      : appt.department;
                    const docName =
                      lang === "ur" && appt.doctor_name_ur
                        ? appt.doctor_name_ur
                        : appt.doctor_name_en;

                    const badgeClass =
                      appt.status === "cancelled"
                        ? "bg-red-100 text-red-700"
                        : appt.status === "completed"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-emerald-100 text-emerald-800";

                    const statusText =
                      appt.status === "cancelled"
                        ? t.statusCancelled
                        : appt.status === "completed"
                        ? t.statusCompleted
                        : t.statusConfirmed;

                    const isVideo = appt.consultation_type === "online_video";

                    return (
                      <tr key={appt.id} className="hover:bg-emerald-50/30">
                        <td className="px-4 py-3 font-bold text-emerald-800 whitespace-nowrap">
                          <Link
                            href={`/confirmation/${encodeURIComponent(
                              appt.appointment_code
                            )}`}
                            className="hover:underline"
                            dir="ltr"
                          >
                            {appt.appointment_code}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {appt.patient_name}
                          </div>
                          <div className="text-xs text-slate-500" dir="ltr">
                            {appt.patient_phone}
                            {appt.patient_cnic ? ` • ${appt.patient_cnic}` : ""}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5 max-w-xs truncate">
                            {appt.reason}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {docName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {deptName}
                            {appt.doctor_room ? (
                              <>
                                {" "}
                                • <span dir="ltr">{appt.doctor_room}</span>
                              </>
                            ) : null}
                          </div>
                        </td>
                        <td
                          className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap"
                          dir="ltr"
                        >
                          {appt.appointment_date}
                        </td>
                        <td className="px-4 py-3 font-medium text-emerald-800 whitespace-nowrap">
                          {formatSlotRange(appt.slot_time, lang)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {isVideo ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              <Video className="h-3 w-3" />
                              <span>{t.onlineVideoLabel}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                              <Building2 className="h-3 w-3" />
                              <span>{t.inPersonLabel}</span>
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-bold ${badgeClass}`}
                          >
                            {statusText}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-end">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {isVideo &&
                              appt.video_room_id &&
                              appt.status !== "cancelled" && (
                                <button
                                  type="button"
                                  onClick={() => setActiveVideoAppt(appt)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                                >
                                  <Video className="h-3 w-3" />
                                  <span>{t.startVideoSession}</span>
                                </button>
                              )}
                            {appt.status === "confirmed" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateApptStatus(
                                      appt.appointment_code,
                                      "completed"
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                                >
                                  <Check className="h-3 w-3" />
                                  {t.markCompleted}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateApptStatus(
                                      appt.appointment_code,
                                      "cancelled"
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                  {t.cancelAppt}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Doctor Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-emerald-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h2 className="text-lg font-bold text-emerald-950">
                {editingId ? t.editModalTitle : t.addModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDoctor} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.selectDepartment}
                </label>
                <select
                  value={form.department}
                  onChange={(e) =>
                    setForm({ ...form, department: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {lang === "ur" ? d.nameUr : d.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.doctorNameEn}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name_en}
                    onChange={(e) =>
                      setForm({ ...form, name_en: e.target.value })
                    }
                    placeholder="Dr. Ahmed Raza"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.doctorNameUr}
                  </label>
                  <input
                    type="text"
                    value={form.name_ur}
                    onChange={(e) =>
                      setForm({ ...form, name_ur: e.target.value })
                    }
                    placeholder="ڈاکٹر احمد رضا"
                    dir="rtl"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Designation ({t.optionalField})
                </label>
                <input
                  type="text"
                  value={form.designation}
                  onChange={(e) =>
                    setForm({ ...form, designation: e.target.value })
                  }
                  placeholder="Consultant Physician"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.qualificationLabel} ({t.optionalField})
                  </label>
                  <input
                    type="text"
                    value={form.qualification}
                    onChange={(e) =>
                      setForm({ ...form, qualification: e.target.value })
                    }
                    placeholder="MBBS, FCPS"
                    dir="ltr"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.roomLabel} ({t.optionalField})
                  </label>
                  <input
                    type="text"
                    value={form.room_number}
                    onChange={(e) =>
                      setForm({ ...form, room_number: e.target.value })
                    }
                    placeholder="105"
                    dir="ltr"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t.opdDaysLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {OPD_DAY_OPTIONS.map((day) => {
                    const selected = form.opd_days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                          selected
                            ? "border-emerald-700 bg-emerald-700 text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {lang === "ur" ? DAY_LABELS[day].shortUr : day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.startTimeLabel}
                  </label>
                  <input
                    type="time"
                    required
                    value={form.start_time}
                    onChange={(e) =>
                      setForm({ ...form, start_time: e.target.value })
                    }
                    dir="ltr"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t.endTimeLabel}
                  </label>
                  <input
                    type="time"
                    required
                    value={form.end_time}
                    onChange={(e) =>
                      setForm({ ...form, end_time: e.target.value })
                    }
                    dir="ltr"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t.saveDoctorBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

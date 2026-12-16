export type Lang = "en" | "ur";

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const OPD_DAY_OPTIONS: Weekday[] = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

export const DAY_LABELS: Record<Weekday, { en: string; ur: string; shortUr: string }> = {
  Sun: { en: "Sunday", ur: "اتوار", shortUr: "اتوار" },
  Mon: { en: "Monday", ur: "پیر", shortUr: "پیر" },
  Tue: { en: "Tuesday", ur: "منگل", shortUr: "منگل" },
  Wed: { en: "Wednesday", ur: "بدھ", shortUr: "بدھ" },
  Thu: { en: "Thursday", ur: "جمعرات", shortUr: "جمعرات" },
  Fri: { en: "Friday", ur: "جمعہ", shortUr: "جمعہ" },
  Sat: { en: "Saturday", ur: "ہفتہ", shortUr: "ہفتہ" },
};

export function parseTimeToMinutes(timeStr: string): number {
  const [hh, mm] = timeStr.split(":").map(Number);
  return (hh || 0) * 60 + (mm || 0);
}

export function formatMinutesTo24(minutes: number): string {
  const hh = Math.floor(minutes / 60);
  const mm = minutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function formatTime12h(time24: string, lang: Lang = "en"): string {
  const [hhStr, mmStr] = time24.split(":");
  const hh = Number(hhStr);
  const mm = Number(mmStr || 0);
  if (Number.isNaN(hh)) return time24;
  const period = hh >= 12 ? (lang === "ur" ? "شام" : "PM") : (lang === "ur" ? "صبح" : "AM");
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, "0")} ${period}`;
}

export function formatSlotRange(slotStart: string, lang: Lang = "en"): string {
  const startMin = parseTimeToMinutes(slotStart);
  const endMin = startMin + 30;
  return `${formatTime12h(slotStart, lang)} - ${formatTime12h(
    formatMinutesTo24(endMin),
    lang
  )}`;
}

export function generateTimeSlots(startTime: string, endTime: string): string[] {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  const slots: string[] = [];
  for (let m = startMin; m + 30 <= endMin; m += 30) {
    slots.push(formatMinutesTo24(m));
  }
  return slots;
}

export function getWeekdayFromDateString(dateStr: string): Weekday | null {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return WEEKDAYS[dt.getDay()];
}

export function getTodayLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type VideoWindowStatus = "too_early" | "open" | "ended";

/**
 * Compute whether the patient's Jitsi video Join button is active
 * (from 10 minutes before until 30 minutes after the appointment time).
 */
export function getVideoSessionWindow(
  appointmentDate: string,
  slotTime: string,
  nowMs: number = Date.now()
): { status: VideoWindowStatus; windowStart: Date; windowEnd: Date } | null {
  const dateParts = appointmentDate.split("-").map(Number);
  const timeParts = slotTime.split(":").map(Number);
  if (dateParts.length !== 3 || timeParts.length < 2) return null;
  const [year, month, day] = dateParts;
  const [hh, mm] = timeParts;
  if ([year, month, day, hh, mm].some(Number.isNaN)) return null;

  const startMs = new Date(year, month - 1, day, hh, mm, 0, 0).getTime();
  const windowStartMs = startMs - 10 * 60 * 1000;
  const windowEndMs = startMs + 30 * 60 * 1000;

  let status: VideoWindowStatus = "open";
  if (nowMs < windowStartMs) status = "too_early";
  else if (nowMs > windowEndMs) status = "ended";

  return {
    status,
    windowStart: new Date(windowStartMs),
    windowEnd: new Date(windowEndMs),
  };
}

export function getUpcomingDates(daysCount = 14): { date: string; weekday: Weekday; labelEn: string; labelUr: string }[] {
  const results: { date: string; weekday: Weekday; labelEn: string; labelUr: string }[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);

  for (let i = 0; i < daysCount; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    const dateStr = `${y}-${m}-${d}`;
    const weekday = WEEKDAYS[dt.getDay()];
    const monthShortEn = dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const labelEn = i === 0 ? `Today (${monthShortEn})` : `${weekday}, ${monthShortEn}`;
    const labelUr =
      i === 0
        ? `آج (${d}/${m})`
        : `${DAY_LABELS[weekday].shortUr} (${d}/${m})`;
    results.push({ date: dateStr, weekday, labelEn, labelUr });
  }
  return results;
}

export const translations = {
  en: {
    brandName: "UOL Online OPD Services",
    brandNameShort: "UOL Online OPD",
    hospitalName: "University of Lahore Teaching Hospital",
    hospitalTagline: "Online OPD Appointment Portal",
    navHome: "Departments",
    navBook: "Book Appointment",
    navLookup: "Find Appointment",
    navAdmin: "Admin Portal",
    toggleLang: "اردو",
    heroBadge: "University of Lahore Teaching Hospital — Raiwind Road, Lahore",
    heroTitle: "UOL Online OPD Services — Book Doctor Appointments",
    heroSubtitle:
      "Skip the morning queues at University of Lahore Teaching Hospital. Choose your department, view verified specialists and room numbers, and reserve a 30-minute OPD time slot in seconds.",
    heroBookBtn: "Book Appointment Now",
    heroCheckLabel: "Already have an Appointment ID?",
    heroCheckPlaceholder: "e.g. UOL-2026-1001",
    heroCheckBtn: "View Slip",
    heroCheckNotFound: "No appointment found with that ID.",
    statDepts: "OPD Departments",
    statDoctors: "Specialist Doctors",
    statSlotDuration: "30-Min OPD Slots",
    statFeeNote: "Instant Confirmation",
    departmentsHeading: "Hospital OPD Departments",
    departmentsSubheading:
      "Select a clinical department to view specialist doctors, qualifications, room numbers, and weekly OPD schedules.",
    doctorsAvailable: "Doctors",
    doctorAvailableSingle: "Doctor",
    viewDoctors: "View Doctors",
    backToDepartments: "All Departments",
    deptDoctorsTitle: "Specialist Doctors",
    qualificationLabel: "Qualification",
    roomLabel: "OPD Room",
    opdDaysLabel: "OPD Days",
    opdTimingsLabel: "OPD Timings",
    bookWithDoctor: "Book Appointment",
    noDoctorsInDept: "No doctors are currently listed in this department.",
    bookingTitle: "Book OPD Appointment",
    bookingSubtitle: "Select a doctor, choose an available OPD date & 30-minute slot, and enter patient details.",
    step1Title: "1. Select Department & Doctor",
    selectDepartment: "Department",
    allDepartments: "All Departments",
    selectDoctor: "Choose Doctor",
    step2Title: "2. Select OPD Date",
    quickDatesLabel: "Upcoming Dates (highlighted = Doctor OPD Days)",
    customDateLabel: "Or pick any date",
    nonOpdDayNotice: "Dr. {name} does not hold OPD on {day}. Available OPD days:",
    step3Title: "3. Select 30-Minute Time Slot",
    slotAvailable: "Available",
    slotBooked: "Booked",
    loadingSlots: "Checking slot availability...",
    selectDateAndDoctorFirst: "Select a doctor and a valid OPD date to view 30-minute time slots.",
    noSlotsAvailable: "No OPD slots are configured for this timing.",
    step4Title: "4. Patient Information",
    patientName: "Patient Full Name",
    patientNamePlaceholder: "e.g. Muhammad Usman",
    patientPhone: "Mobile Phone Number",
    patientPhonePlaceholder: "e.g. 0300-1234567",
    patientCnic: "CNIC Number (Optional)",
    patientCnicPlaceholder: "e.g. 35202-1234567-1",
    visitReason: "Reason for Visit / Symptoms",
    visitReasonPlaceholder: "Briefly describe symptoms or reason for consultation",
    confirmBookingBtn: "Confirm Appointment",
    bookingSubmitting: "Confirming Appointment...",
    requiredField: "Required",
    optionalField: "Optional",
    selectedSummaryTitle: "Appointment Summary",
    confirmPageBadge: "Appointment Confirmed",
    confirmPageTitle: "Your OPD Appointment is Reserved",
    confirmPageSubtitle: "Please arrive 15 minutes before your slot time and show this Appointment ID at the OPD reception desk.",
    appointmentIdLabel: "Appointment ID",
    statusLabel: "Status",
    statusConfirmed: "Confirmed",
    statusCancelled: "Cancelled",
    statusCompleted: "Completed",
    printSlip: "Print Appointment Slip",
    bookAnother: "Book Another Appointment",
    backHome: "Back to Home",
    patientDetailsHeading: "Patient Details",
    doctorDetailsHeading: "Doctor & Schedule",
    dateLabel: "Appointment Date",
    timeSlotLabel: "Time Slot",
    adminTitle: "UOL Online OPD Services — Admin Portal",
    adminSubtitle: "Manage OPD doctors, weekly schedules, 30-minute slot timings, and view all patient appointments.",
    tabDoctors: "Doctors & Timings",
    tabAppointments: "All Appointments",
    addDoctorBtn: "Add New Doctor",
    editDoctorBtn: "Edit",
    deleteDoctorBtn: "Remove",
    saveDoctorBtn: "Save Doctor",
    cancelBtn: "Cancel",
    doctorNameEn: "Doctor Name (English)",
    doctorNameUr: "Doctor Name (Urdu - Optional)",
    startTimeLabel: "OPD Start Time",
    endTimeLabel: "OPD End Time",
    editModalTitle: "Edit Doctor & OPD Timings",
    addModalTitle: "Add New Doctor",
    searchAppointmentsPlaceholder: "Search by Appointment ID, patient name, or phone...",
    filterByDept: "Filter Department",
    filterByDate: "Filter Date",
    clearFilters: "Clear",
    markCompleted: "Complete",
    cancelAppt: "Cancel",
    noAppointmentsFound: "No appointments match your filter.",
    footerText: "UOL Online OPD Services — University of Lahore Teaching Hospital (UOLTH)",
    footerEmergency: "For medical emergencies, please call 1122 or visit the UOLTH Emergency & Trauma Center (24/7) directly.",
    consultationTypeLabel: "Consultation Mode",
    inPersonLabel: "In-Person OPD Visit",
    inPersonDesc: "Visit the specialist doctor in the hospital OPD room.",
    onlineVideoLabel: "Online Video Consultation",
    onlineVideoDesc: "Join a live video call from your appointment slip.",
    videoJoinBtn: "Join Video Consultation",
    videoCloseBtn: "Leave Video",
    videoRoomLabel: "Video Room ID",
    videoWindowActive: "Video room is open now (10 min before until 30 min after slot).",
    videoWindowEarly: "Join button activates 10 minutes before your scheduled appointment time.",
    videoWindowEnded: "The video consultation window for this slot has ended.",
    startVideoSession: "Start Session",
    activeVideoSessionTitle: "Doctor Video Consultation Room",
    endVideoSession: "Close Session",
    chatLauncher: "OPD Assistant",
    chatTitle: "UOL OPD Help Desk",
    chatSubtitle: "Urdu, Roman Urdu & English",
    chatDisclaimer: "No diagnosis. Emergencies: call 1122.",
    chatWelcome: "Ask about OPD doctors, departments, timings, rooms, or your Appointment ID in English, Urdu, or Roman Urdu.",
    chatPlaceholder: "Ask about doctors, timings, or Appointment ID...",
    chatThinking: "Checking OPD records...",
    adminLoginTitle: "Admin Portal Login",
    adminLoginSubtitle: "Enter the hospital administrator password configured in .env.local to manage doctors, schedules, and video sessions.",
    adminPasswordLabel: "Administrator Password",
    adminPasswordPlaceholder: "Enter admin password",
    adminLoginBtn: "Sign In to Admin Portal",
    adminLoggingIn: "Verifying...",
    adminLogoutBtn: "Sign Out",
    tabOnlineSessions: "Online Sessions",
    joinSessionBtn: "Join session",
    patientWaitingBadge: "Patient waiting",
    sessionArrivedBanner: "Online Consultation Ready",
    patientWaitingBanner: "Patient waiting in video room",
    noOnlineSessions: "No upcoming online video appointments.",
    autoRefreshNote: "Auto-refreshes every 10 seconds",
    muteRingtone: "Silence Ringtone",
    ringtoneMuted: "Ringtone Muted",
    enableNotifications: "Enable Browser Notifications",
    videoTestModeActive: "VIDEO_TEST_MODE active",
  },
  ur: {
    brandName: "یو او ایل آن لائن او پی ڈی سروسز",
    brandNameShort: "یو او ایل آن لائن او پی ڈی",
    hospitalName: "یونیورسٹی آف لاہور ٹیچنگ ہسپتال",
    hospitalTagline: "آن لائن او پی ڈی اپائنٹمنٹ پورٹل",
    navHome: "شعبہ جات",
    navBook: "اپائنٹمنٹ بُک کریں",
    navLookup: "اپائنٹمنٹ تلاش کریں",
    navAdmin: "ایڈمن پورٹل",
    toggleLang: "English",
    heroBadge: "یونیورسٹی آف لاہور ٹیچنگ ہسپتال — رائیونڈ روڈ، لاہور",
    heroTitle: "یو او ایل آن لائن او پی ڈی سروسز — ڈاکٹر اپائنٹمنٹ بُک کریں",
    heroSubtitle:
      "یونیورسٹی آف لاہور ٹیچنگ ہسپتال میں صبح کی لمبی قطاروں سے بچیں۔ اپنا شعبہ منتخب کریں، مستند ڈاکٹرز اور کمرہ نمبر دیکھیں اور 30 منٹ کا او پی ڈی وقت فوراً محفوظ کریں۔",
    heroBookBtn: "ابھی اپائنٹمنٹ بُک کریں",
    heroCheckLabel: "کیا آپ کے پاس پہلے سے اپائنٹمنٹ آئی ڈی ہے؟",
    heroCheckPlaceholder: "مثلاً UOL-2026-1001",
    heroCheckBtn: "سلپ دیکھیں",
    heroCheckNotFound: "اس آئی ڈی کے ساتھ کوئی اپائنٹمنٹ نہیں ملی۔",
    statDepts: "او پی ڈی شعبہ جات",
    statDoctors: "ماہر ڈاکٹرز",
    statSlotDuration: "30 منٹ کے سلاٹس",
    statFeeNote: "فوری تصدیق",
    departmentsHeading: "ہسپتال کے او پی ڈی شعبہ جات",
    departmentsSubheading:
      "ماہر ڈاکٹرز، ان کی تعلیمی اسناد، کمرہ نمبر اور ہفتہ وار او پی ڈی اوقات دیکھنے کے لیے شعبہ منتخب کریں۔",
    doctorsAvailable: "ڈاکٹرز",
    doctorAvailableSingle: "ڈاکٹر",
    viewDoctors: "ڈاکٹرز دیکھیں",
    backToDepartments: "تمام شعبہ جات",
    deptDoctorsTitle: "ماہر ڈاکٹرز",
    qualificationLabel: "قابلیت",
    roomLabel: "او پی ڈی کمرہ",
    opdDaysLabel: "او پی ڈی کے دن",
    opdTimingsLabel: "او پی ڈی اوقات",
    bookWithDoctor: "اپائنٹمنٹ بُک کریں",
    noDoctorsInDept: "اس شعبے میں فی الحال کوئی ڈاکٹر موجود نہیں ہے۔",
    bookingTitle: "او پی ڈی اپائنٹمنٹ بُک کریں",
    bookingSubtitle: "ڈاکٹر منتخب کریں، دستیاب او پی ڈی تاریخ اور 30 منٹ کا وقت چنیں، اور مریض کی تفصیلات درج کریں۔",
    step1Title: "1۔ شعبہ اور ڈاکٹر منتخب کریں",
    selectDepartment: "شعبہ",
    allDepartments: "تمام شعبہ جات",
    selectDoctor: "ڈاکٹر منتخب کریں",
    step2Title: "2۔ او پی ڈی تاریخ منتخب کریں",
    quickDatesLabel: "آنے والی تاریخیں (سبز = ڈاکٹر کے او پی ڈی دن)",
    customDateLabel: "یا کوئی اور تاریخ منتخب کریں",
    nonOpdDayNotice: "ڈاکٹر {name} کا {day} کو او پی ڈی نہیں ہوتا۔ دستیاب دن:",
    step3Title: "3۔ 30 منٹ کا ٹائم سلاٹ منتخب کریں",
    slotAvailable: "دستیاب",
    slotBooked: "بُک شدہ",
    loadingSlots: "دستیاب اوقات چیک کیے جا رہے ہیں...",
    selectDateAndDoctorFirst: "30 منٹ کے سلاٹس دیکھنے کے لیے ڈاکٹر اور درست او پی ڈی تاریخ منتخب کریں۔",
    noSlotsAvailable: "ان اوقات کے لیے کوئی سلاٹ دستیاب نہیں ہے۔",
    step4Title: "4۔ مریض کی معلومات",
    patientName: "مریض کا پورا نام",
    patientNamePlaceholder: "مثلاً محمد عثمان",
    patientPhone: "موبائل فون نمبر",
    patientPhonePlaceholder: "مثلاً 0300-1234567",
    patientCnic: "شناختی کارڈ نمبر (اختیاری)",
    patientCnicPlaceholder: "مثلاً 35202-1234567-1",
    visitReason: "معائنے کی وجہ / علامات",
    visitReasonPlaceholder: "علامات یا معائنے کی وجہ مختصراً لکھیں",
    confirmBookingBtn: "اپائنٹمنٹ کی تصدیق کریں",
    bookingSubmitting: "اپائنٹمنٹ بُک ہو رہی ہے...",
    requiredField: "لازمی",
    optionalField: "اختیاری",
    selectedSummaryTitle: "اپائنٹمنٹ کا خلاصہ",
    confirmPageBadge: "اپائنٹمنٹ کنفرم ہو گئی",
    confirmPageTitle: "آپ کی او پی ڈی اپائنٹمنٹ محفوظ ہو گئی ہے",
    confirmPageSubtitle: "براہ کرم اپنے مقررہ وقت سے 15 منٹ پہلے تشریف لائیں اور او پی ڈی استقبالیہ پر یہ اپائنٹمنٹ آئی ڈی دکھائیں۔",
    appointmentIdLabel: "اپائنٹمنٹ آئی ڈی",
    statusLabel: "حیثیت",
    statusConfirmed: "کنفرم شدہ",
    statusCancelled: "منسوخ شدہ",
    statusCompleted: "مکمل",
    printSlip: "اپائنٹمنٹ سلپ پرنٹ کریں",
    bookAnother: "ایک اور اپائنٹمنٹ بُک کریں",
    backHome: "ہوم پیج پر واپس",
    patientDetailsHeading: "مریض کی تفصیلات",
    doctorDetailsHeading: "ڈاکٹر اور شیڈول",
    dateLabel: "اپائنٹمنٹ کی تاریخ",
    timeSlotLabel: "ٹائم سلاٹ",
    adminTitle: "یو او ایل آن لائن او پی ڈی سروسز — ایڈمن پورٹل",
    adminSubtitle: "او پی ڈی ڈاکٹرز، ہفتہ وار دن، 30 منٹ کے اوقات ترتیب دیں اور تمام اپائنٹمنٹس دیکھیں۔",
    tabDoctors: "ڈاکٹرز اور اوقات",
    tabAppointments: "تمام اپائنٹمنٹس",
    addDoctorBtn: "نیا ڈاکٹر شامل کریں",
    editDoctorBtn: "ترمیم",
    deleteDoctorBtn: "ختم کریں",
    saveDoctorBtn: "محفوظ کریں",
    cancelBtn: "منسوخ کریں",
    doctorNameEn: "ڈاکٹر کا نام (انگریزی)",
    doctorNameUr: "ڈاکٹر کا نام (اردو - اختیاری)",
    startTimeLabel: "او پی ڈی شروع ہونے کا وقت",
    endTimeLabel: "او پی ڈی ختم ہونے کا وقت",
    editModalTitle: "ڈاکٹر اور او پی ڈی اوقات میں ترمیم",
    addModalTitle: "نیا ڈاکٹر شامل کریں",
    searchAppointmentsPlaceholder: "اپائنٹمنٹ آئی ڈی، مریض کے نام یا فون سے تلاش کریں...",
    filterByDept: "شعبہ منتخب کریں",
    filterByDate: "تاریخ منتخب کریں",
    clearFilters: "صاف کریں",
    markCompleted: "مکمل",
    cancelAppt: "منسوخ",
    noAppointmentsFound: "آپ کی تلاش کے مطابق کوئی اپائنٹمنٹ نہیں ملی۔",
    footerText: "یو او ایل آن لائن او پی ڈی سروسز — یونیورسٹی آف لاہور ٹیچنگ ہسپتال",
    footerEmergency: "طبی ایمرجنسی کی صورت میں فوراً 1122 پر کال کریں یا ہسپتال کے 24/7 ایمرجنسی و ٹراما سینٹر تشریف لائیں۔",
    consultationTypeLabel: "معائنے کا طریقہ",
    inPersonLabel: "ہسپتال میں بالمشافہ معائنہ",
    inPersonDesc: "مقررہ او پی ڈی کمرے میں ڈاکٹر سے براہِ راست معائنہ کروائیں۔",
    onlineVideoLabel: "آن لائن ویڈیو مشاورت",
    onlineVideoDesc: "اپنی اپائنٹمنٹ سلپ سے براہِ راست ویڈیو کال جوائن کریں۔",
    videoJoinBtn: "ویڈیو مشاورت جوائن کریں",
    videoCloseBtn: "ویڈیو بند کریں",
    videoRoomLabel: "ویڈیو روم آئی ڈی",
    videoWindowActive: "ویڈیو روم اب کھلا ہے (وقت سے 10 منٹ پہلے تا 30 منٹ بعد تک)۔",
    videoWindowEarly: "ویڈیو جوائن بٹن آپ کے مقررہ وقت سے 10 منٹ پہلے فعال ہوگا۔",
    videoWindowEnded: "اس اپائنٹمنٹ کا ویڈیو مشاورتی وقت ختم ہو چکا ہے۔",
    startVideoSession: "سیشن شروع کریں",
    activeVideoSessionTitle: "ڈاکٹر ویڈیو مشاورتی روم",
    endVideoSession: "سیشن بند کریں",
    chatLauncher: "او پی ڈی اسسٹنٹ",
    chatTitle: "یو او ایل او پی ڈی ہیلپ ڈیسک",
    chatSubtitle: "اردو، رومن اردو اور انگریزی",
    chatDisclaimer: "تشخیص نہیں۔ ایمرجنسی میں 1122 پر کال کریں۔",
    chatWelcome: "ڈاکٹرز، شعبہ جات، او پی ڈی اوقات، کمرہ نمبر یا اپنی اپائنٹمنٹ آئی ڈی کے بارے میں اردو، رومن اردو یا انگریزی میں پوچھیں۔",
    chatPlaceholder: "ڈاکٹرز، اوقات یا اپائنٹمنٹ آئی ڈی کے بارے میں پوچھیں...",
    chatThinking: "او پی ڈی ریکارڈ چیک کیا جا رہا ہے...",
    adminLoginTitle: "ایڈمن پورٹل لاگ ان",
    adminLoginSubtitle: "ڈاکٹرز، شیڈول اور ویڈیو سیشنز منظم کرنے کے لیے .env.local میں مقررہ ایڈمن پاس ورڈ درج کریں۔",
    adminPasswordLabel: "ایڈمن پاس ورڈ",
    adminPasswordPlaceholder: "ایڈمن پاس ورڈ درج کریں",
    adminLoginBtn: "ایڈمن پورٹل میں لاگ ان کریں",
    adminLoggingIn: "تصدیق ہو رہی ہے...",
    adminLogoutBtn: "لاگ آؤٹ",
    tabOnlineSessions: "آن لائن سیشنز",
    joinSessionBtn: "سیشن جوائن کریں",
    patientWaitingBadge: "مریض انتظار کر رہا ہے",
    sessionArrivedBanner: "آن لائن مشاورت کا وقت ہو گیا ہے",
    patientWaitingBanner: "مریض ویڈیو روم میں انتظار کر رہا ہے",
    noOnlineSessions: "کوئی آنے والی آن لائن ویڈیو اپائنٹمنٹ موجود نہیں ہے۔",
    autoRefreshNote: "ہر 10 سیکنڈ بعد خودکار اپڈیٹ",
    muteRingtone: "رنگ ٹون بند کریں",
    ringtoneMuted: "رنگ ٹون خاموش",
    enableNotifications: "براؤزر نوٹیفکیشن فعال کریں",
    videoTestModeActive: "VIDEO_TEST_MODE فعال ہے",
  },
} as const;

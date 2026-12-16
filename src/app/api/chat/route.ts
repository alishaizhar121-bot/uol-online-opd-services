import { NextRequest, NextResponse } from "next/server";
import { getDb, mapDoctorRow } from "@/lib/db";
import { DEPARTMENTS } from "@/lib/departments";
import {
  getTodayLocalDateString,
  getWeekdayFromDateString,
} from "@/lib/i18n";

export const dynamic = "force-dynamic";

interface ChatMessageInput {
  role: "user" | "assistant";
  content: string;
}

async function callGemini(
  apiKey: string,
  systemInstruction: string,
  messages: ChatMessageInput[]
): Promise<string> {
  const preferredModel =
    process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const modelsToTry = Array.from(
    new Set([preferredModel, "gemini-3.5-flash-lite", "gemini-3.5-flash"])
  );

  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  let lastError = "Gemini API request failed.";

  for (const model of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: Array<{
          finishReason?: string;
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("")
          .trim() || "";
      if (text) return text;
      const bodyStr = JSON.stringify(data);
      console.error(
        `Gemini API empty response [${model}] HTTP ${res.status}:`,
        bodyStr
      );
      lastError = `Gemini (${model}) returned empty text (HTTP ${res.status}): ${bodyStr.slice(
        0,
        300
      )}`;
      continue;
    }

    const errText = await res.text();
    console.error(`Gemini API error [${model}] HTTP ${res.status}:`, errText);
    lastError = `Gemini (${model}) HTTP ${res.status}: ${errText.slice(0, 500)}`;
    if (res.status !== 404) {
      break;
    }
  }

  throw new Error(lastError);
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured in .env.local. Please add your Gemini API key and restart the server.",
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages: ChatMessageInput[] = rawMessages
      .filter(
        (m: unknown): m is ChatMessageInput =>
          typeof m === "object" &&
          m !== null &&
          ((m as ChatMessageInput).role === "user" ||
            (m as ChatMessageInput).role === "assistant") &&
          typeof (m as ChatMessageInput).content === "string" &&
          (m as ChatMessageInput).content.trim().length > 0
      )
      .slice(-12);

    if (messages.length === 0) {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const doctorRes = await db.execute(
      "SELECT * FROM doctors WHERE active = 1 ORDER BY department ASC, id ASC"
    );
    const doctors = doctorRes.rows.map(mapDoctorRow);

    const today = getTodayLocalDateString();
    const bookedRes = await db.execute({
      sql: `
        SELECT doctor_id, appointment_date, slot_time, consultation_type, status
        FROM appointments
        WHERE status != 'cancelled' AND appointment_date >= ?
        ORDER BY appointment_date ASC, slot_time ASC
        LIMIT 200
      `,
      args: [today],
    });
    const bookedSlots = bookedRes.rows.map((r) => ({
      doctor_id: Number(r.doctor_id),
      appointment_date: String(r.appointment_date ?? ""),
      slot_time: String(r.slot_time ?? ""),
      consultation_type: String(r.consultation_type ?? ""),
      status: String(r.status ?? ""),
    }));

    const totalRes = await db.execute(
      "SELECT COUNT(*) as total FROM appointments"
    );
    const totalAppointments = Number(totalRes.rows[0]?.total ?? 0);

    const allText = messages.map((m) => m.content).join(" ");
    const codeMatches = Array.from(
      new Set(allText.match(/\bUOL-\d{4}-\d+\b/gi) || [])
    ).slice(0, 5);

    const lookedUpAppointments = [];
    for (const code of codeMatches) {
      const rowRes = await db.execute({
        sql: `
          SELECT a.appointment_code, a.department, a.appointment_date, a.slot_time,
                 a.consultation_type, a.status, a.patient_name,
                 d.name_en as doctor_name_en, d.name_ur as doctor_name_ur, d.room_number as doctor_room
          FROM appointments a
          JOIN doctors d ON a.doctor_id = d.id
          WHERE UPPER(a.appointment_code) = UPPER(?)
        `,
        args: [code],
      });
      if (rowRes.rows.length > 0) {
        const r = rowRes.rows[0];
        lookedUpAppointments.push({
          appointment_code: String(r.appointment_code ?? ""),
          department: String(r.department ?? ""),
          appointment_date: String(r.appointment_date ?? ""),
          slot_time: String(r.slot_time ?? ""),
          consultation_type: String(r.consultation_type ?? ""),
          status: String(r.status ?? ""),
          patient_name: String(r.patient_name ?? ""),
          doctor_name_en: String(r.doctor_name_en ?? ""),
          doctor_name_ur: String(r.doctor_name_ur ?? ""),
          doctor_room: String(r.doctor_room ?? ""),
        });
      }
    }

    const deptContext = DEPARTMENTS.map((d) => ({
      slug: d.slug,
      name_en: d.nameEn,
      name_ur: d.nameUr,
      location_en: d.floorEn,
      location_ur: d.floorUr,
      scope: d.descEn,
    }));

    const doctorContext = doctors.map((d) => ({
      id: d.id,
      name_en: d.name_en,
      name_ur: d.name_ur,
      department: d.department,
      designation: d.designation || "Not specified in database",
      qualification: d.qualification || "Not specified in database",
      room_number: d.room_number || "Not assigned in database",
      opd_days: d.opd_days,
      start_time: d.start_time,
      end_time: d.end_time,
      slot_duration_minutes: 30,
    }));

    const systemInstruction = [
      "You are the official OPD Help Desk Assistant for University of Lahore Teaching Hospital (UOL Online OPD Services, Raiwind Road, Lahore).",
      "",
      "STRICT RULES:",
      "1. LANGUAGE: Always reply in the exact language/script of the user's latest message: English, Urdu (اردو script), or Roman Urdu. Keep replies clear, polite, and concise. Do NOT use any emojis.",
      "2. DATABASE-ONLY ANSWERS: Answer ONLY using the Doctors, Departments, and Appointments database JSON provided below. Do NOT invent doctors, qualifications, fees, phone numbers, room numbers, timings, or appointment statuses. If a piece of information is not in the provided database, explicitly state that it is not available in the hospital OPD database.",
      "3. NO MEDICAL DIAGNOSIS OR TREATMENT: Never provide medical diagnoses, interpret symptoms as a disease, or prescribe/suggest medicines. Politely clarify that you cannot give medical diagnosis or treatment advice, and suggest booking an OPD appointment (In-Person or Online Video) with the relevant department/doctor from the database.",
      "4. EMERGENCIES: If the user mentions any medical emergency or urgent symptoms (such as chest pain, heart attack, severe bleeding, difficulty breathing, unconsciousness, stroke, severe injury/trauma, poisoning, or asks about an emergency in English, Urdu, or Roman Urdu), immediately tell them to call 1122 (Rescue 1122) or visit the UOLTH 24/7 Emergency & Trauma Center immediately.",
      "5. BOOKING & VIDEO GUIDANCE: Mention that appointments use 30-minute slots, support both In-Person OPD visits and Online Video consultations (via Jitsi Meet on the appointment slip from 10 minutes before until 30 minutes after the appointment), and can be booked on the /book page.",
      "6. PRIVACY: Only reveal appointment details for Appointment IDs explicitly provided by the user (listed in queried_appointments). For general slot questions, use booked_upcoming_slots to tell which slots are already taken or free.",
      "",
      `TODAY_LOCAL_DATE: ${today}`,
      `TODAY_WEEKDAY: ${getWeekdayFromDateString(today) || "Unknown"}`,
      `DATABASE_JSON: ${JSON.stringify({
        departments: deptContext,
        doctors: doctorContext,
        total_appointments_in_db: totalAppointments,
        booked_upcoming_slots: bookedSlots,
        queried_appointments: lookedUpAppointments,
      })}`,
    ].join("\n");

    const reply = await callGemini(apiKey, systemInstruction, messages);
    return NextResponse.json({ reply });
  } catch (err) {
    const rawMessage =
      err instanceof Error ? err.message : "Unknown AI assistant error.";
    const safeMessage = rawMessage.replace(/key=[^&\s]+/gi, "key=[REDACTED]");
    console.error("POST /api/chat error:", safeMessage);
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}

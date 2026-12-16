import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { InValue } from "@libsql/client";
import { isRequestAdmin } from "@/lib/admin-auth";
import { getDb, mapAppointmentRow, mapDoctorRow } from "@/lib/db";
import {
  generateTimeSlots,
  getTodayLocalDateString,
  getWeekdayFromDateString,
} from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    if (!isRequestAdmin(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    const department = req.nextUrl.searchParams
      .get("department")
      ?.trim()
      .toLowerCase();
    const date = req.nextUrl.searchParams.get("date")?.trim();
    const search = req.nextUrl.searchParams.get("q")?.trim();

    let sql = `
      SELECT a.*,
             d.name_en as doctor_name_en,
             d.name_ur as doctor_name_ur,
             d.designation as doctor_designation,
             d.qualification as doctor_qualification,
             d.room_number as doctor_room
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
    `;
    const conditions: string[] = [];
    const args: InValue[] = [];

    if (department && department !== "all") {
      conditions.push("a.department = ?");
      args.push(department);
    }
    if (date) {
      conditions.push("a.appointment_date = ?");
      args.push(date);
    }
    if (search) {
      conditions.push(
        "(a.appointment_code LIKE ? OR a.patient_name LIKE ? OR a.patient_phone LIKE ?)"
      );
      const pattern = `%${search}%`;
      args.push(pattern, pattern, pattern);
    }

    if (conditions.length > 0) {
      sql += " WHERE " + conditions.join(" AND ");
    }
    sql += " ORDER BY a.appointment_date DESC, a.slot_time ASC, a.id DESC";

    const res = await db.execute({ sql, args });
    return NextResponse.json({
      appointments: res.rows.map(mapAppointmentRow),
      videoTestMode: process.env.VIDEO_TEST_MODE === "true",
    });
  } catch (err) {
    console.error("GET /api/appointments error:", err);
    return NextResponse.json(
      { error: "Failed to load appointments" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const doctorId = Number(body.doctorId);
    const appointmentDate = String(body.appointmentDate || "").trim();
    const slotTime = String(body.slotTime || "").trim();
    const patientName = String(body.patientName || "").trim();
    const patientPhone = String(body.patientPhone || "").trim();
    const patientCnic = String(body.patientCnic || "").trim() || null;
    const reason = String(body.reason || "").trim();
    const rawType = String(body.consultationType || "in_person").trim();
    const consultationType =
      rawType === "online_video"
        ? "online_video"
        : rawType === "in_person"
        ? "in_person"
        : "";

    if (!consultationType) {
      return NextResponse.json(
        { error: "Invalid consultation type." },
        { status: 400 }
      );
    }

    if (
      !doctorId ||
      !appointmentDate ||
      !slotTime ||
      !patientName ||
      !patientPhone ||
      !reason
    ) {
      return NextResponse.json(
        { error: "Please fill in all required fields." },
        { status: 400 }
      );
    }

    const weekday = getWeekdayFromDateString(appointmentDate);
    if (!weekday) {
      return NextResponse.json(
        { error: "Invalid appointment date." },
        { status: 400 }
      );
    }

    const today = getTodayLocalDateString();
    if (appointmentDate < today) {
      return NextResponse.json(
        { error: "Cannot book an appointment in the past." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const docRes = await db.execute({
      sql: "SELECT * FROM doctors WHERE id = ? AND active = 1",
      args: [doctorId],
    });

    if (docRes.rows.length === 0) {
      return NextResponse.json({ error: "Doctor not found." }, { status: 404 });
    }

    const doctor = mapDoctorRow(docRes.rows[0]);
    if (!doctor.opd_days.includes(weekday)) {
      return NextResponse.json(
        { error: `Doctor does not hold OPD on ${weekday}.` },
        { status: 400 }
      );
    }

    const validSlots = generateTimeSlots(doctor.start_time, doctor.end_time);
    if (!validSlots.includes(slotTime)) {
      return NextResponse.json(
        { error: "Selected time slot is outside doctor OPD hours." },
        { status: 400 }
      );
    }

    const existingSlot = await db.execute({
      sql: `
        SELECT id FROM appointments
        WHERE doctor_id = ? AND appointment_date = ? AND slot_time = ? AND status != 'cancelled'
      `,
      args: [doctorId, appointmentDate, slotTime],
    });

    if (existingSlot.rows.length > 0) {
      return NextResponse.json(
        {
          error:
            "This 30-minute slot has already been booked. Please select another slot.",
        },
        { status: 409 }
      );
    }

    const maxRes = await db.execute(
      "SELECT COALESCE(MAX(id), 0) as maxId FROM appointments"
    );
    const maxId = Number(maxRes.rows[0]?.maxId ?? 0);
    const year = appointmentDate.slice(0, 4) || String(new Date().getFullYear());
    const seq = 1001 + maxId;
    const appointmentCode = `UOL-${year}-${seq}`;

    const videoRoomId =
      consultationType === "online_video"
        ? `uol-opd-${crypto.randomBytes(6).toString("hex")}`
        : null;

    const info = await db.execute({
      sql: `
        INSERT INTO appointments (
          appointment_code, doctor_id, department, appointment_date, slot_time,
          patient_name, patient_phone, patient_cnic, reason, consultation_type, video_room_id, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')
      `,
      args: [
        appointmentCode,
        doctor.id,
        doctor.department,
        appointmentDate,
        slotTime,
        patientName,
        patientPhone,
        patientCnic,
        reason,
        consultationType,
        videoRoomId,
      ],
    });

    const createdRes = await db.execute({
      sql: `
        SELECT a.*,
               d.name_en as doctor_name_en,
               d.name_ur as doctor_name_ur,
               d.designation as doctor_designation,
               d.qualification as doctor_qualification,
               d.room_number as doctor_room
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE a.id = ?
      `,
      args: [Number(info.lastInsertRowid)],
    });

    return NextResponse.json(
      { appointment: mapAppointmentRow(createdRes.rows[0]) },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (
      message.includes("UNIQUE constraint failed") ||
      message.includes("SQLITE_CONSTRAINT")
    ) {
      return NextResponse.json(
        {
          error:
            "This 30-minute slot has already been booked. Please choose another.",
        },
        { status: 409 }
      );
    }
    console.error("POST /api/appointments error:", err);
    return NextResponse.json(
      { error: "Failed to create appointment." },
      { status: 500 }
    );
  }
}

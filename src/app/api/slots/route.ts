import { NextRequest, NextResponse } from "next/server";
import { getDb, mapDoctorRow } from "@/lib/db";
import { generateTimeSlots, getWeekdayFromDateString } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const doctorId = Number(req.nextUrl.searchParams.get("doctorId"));
    const date = req.nextUrl.searchParams.get("date")?.trim() || "";

    if (!doctorId || !date) {
      return NextResponse.json(
        { error: "doctorId and date are required" },
        { status: 400 }
      );
    }

    const weekday = getWeekdayFromDateString(date);
    if (!weekday) {
      return NextResponse.json(
        { error: "Invalid date format" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const docRes = await db.execute({
      sql: "SELECT * FROM doctors WHERE id = ?",
      args: [doctorId],
    });

    if (docRes.rows.length === 0) {
      return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
    }

    const doctor = mapDoctorRow(docRes.rows[0]);
    const isOpdDay = doctor.opd_days.includes(weekday);

    if (!isOpdDay) {
      return NextResponse.json({
        isOpdDay: false,
        weekday,
        doctor,
        slots: [],
      });
    }

    const allSlots = generateTimeSlots(doctor.start_time, doctor.end_time);
    const bookedRes = await db.execute({
      sql: `
        SELECT slot_time FROM appointments
        WHERE doctor_id = ? AND appointment_date = ? AND status != 'cancelled'
      `,
      args: [doctorId, date],
    });

    const bookedSet = new Set(bookedRes.rows.map((r) => String(r.slot_time)));
    const slots = allSlots.map((time) => ({
      time,
      available: !bookedSet.has(time),
    }));

    return NextResponse.json({
      isOpdDay: true,
      weekday,
      doctor,
      slots,
    });
  } catch (err) {
    console.error("GET /api/slots error:", err);
    return NextResponse.json(
      { error: "Failed to load slots" },
      { status: 500 }
    );
  }
}

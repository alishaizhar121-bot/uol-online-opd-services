import { NextRequest, NextResponse } from "next/server";
import { isRequestAdmin } from "@/lib/admin-auth";
import { getDb, mapAppointmentRow } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const lookup = decodeURIComponent(id).trim();
    const db = await getDb();

    const res = await db.execute({
      sql: `
        SELECT a.*,
               d.name_en as doctor_name_en,
               d.name_ur as doctor_name_ur,
               d.designation as doctor_designation,
               d.qualification as doctor_qualification,
               d.room_number as doctor_room
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE UPPER(a.appointment_code) = UPPER(?) OR CAST(a.id AS TEXT) = ?
      `,
      args: [lookup, lookup],
    });

    if (res.rows.length === 0) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      appointment: mapAppointmentRow(res.rows[0]),
      videoTestMode: process.env.VIDEO_TEST_MODE === "true",
    });
  } catch (err) {
    console.error("GET /api/appointments/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to fetch appointment" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isRequestAdmin(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    const lookup = decodeURIComponent(id).trim();
    const body = await req.json();
    const status = String(body.status || "").trim();

    if (!["confirmed", "completed", "cancelled"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const db = await getDb();
    const res = await db.execute({
      sql: "UPDATE appointments SET status = ? WHERE UPPER(appointment_code) = UPPER(?) OR CAST(id AS TEXT) = ?",
      args: [status, lookup, lookup],
    });

    if (res.rowsAffected === 0) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ updated: true, status });
  } catch (err) {
    console.error("PATCH /api/appointments/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update appointment" },
      { status: 500 }
    );
  }
}

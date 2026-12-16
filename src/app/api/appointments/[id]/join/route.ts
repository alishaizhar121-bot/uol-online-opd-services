import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getVideoSessionWindow } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const lookup = decodeURIComponent(id).trim();
    const db = await getDb();

    const res = await db.execute({
      sql: `
        SELECT id, appointment_code, appointment_date, slot_time,
               consultation_type, video_room_id, status
        FROM appointments
        WHERE UPPER(appointment_code) = UPPER(?) OR CAST(id AS TEXT) = ?
      `,
      args: [lookup, lookup],
    });

    if (res.rows.length === 0) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }

    const row = res.rows[0];
    const apptId = Number(row.id);
    const consultationType = String(row.consultation_type ?? "");
    const videoRoomId =
      row.video_room_id != null ? String(row.video_room_id) : null;
    const status = String(row.status ?? "");
    const appointmentDate = String(row.appointment_date ?? "");
    const slotTime = String(row.slot_time ?? "");

    if (consultationType !== "online_video" || !videoRoomId) {
      return NextResponse.json(
        { error: "Not an online video appointment" },
        { status: 400 }
      );
    }

    if (status === "cancelled") {
      return NextResponse.json(
        { error: "Appointment is cancelled" },
        { status: 400 }
      );
    }

    const testMode = process.env.VIDEO_TEST_MODE === "true";
    const win = getVideoSessionWindow(appointmentDate, slotTime);
    if (!testMode && (!win || win.status !== "open")) {
      return NextResponse.json(
        { error: "Video session is not open yet" },
        { status: 403 }
      );
    }

    const joinedAt = new Date().toISOString();
    await db.execute({
      sql: "UPDATE appointments SET patient_joined_at = ? WHERE id = ?",
      args: [joinedAt, apptId],
    });

    return NextResponse.json({ waiting: true, patient_joined_at: joinedAt });
  } catch (err) {
    console.error("POST /api/appointments/[id]/join error:", err);
    return NextResponse.json(
      { error: "Failed to register patient join" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const lookup = decodeURIComponent(id).trim();
    const db = await getDb();

    await db.execute({
      sql: `
        UPDATE appointments
        SET patient_joined_at = NULL
        WHERE UPPER(appointment_code) = UPPER(?) OR CAST(id AS TEXT) = ?
      `,
      args: [lookup, lookup],
    });

    return NextResponse.json({ waiting: false });
  } catch (err) {
    console.error("DELETE /api/appointments/[id]/join error:", err);
    return NextResponse.json(
      { error: "Failed to clear patient waiting state" },
      { status: 500 }
    );
  }
}

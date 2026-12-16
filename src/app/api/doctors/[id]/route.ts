import { NextRequest, NextResponse } from "next/server";
import { isRequestAdmin } from "@/lib/admin-auth";
import { getDb, mapDoctorRow } from "@/lib/db";
import { getDepartmentBySlug } from "@/lib/departments";
import { parseTimeToMinutes } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    const res = await db.execute({
      sql: "SELECT * FROM doctors WHERE id = ?",
      args: [Number(id)],
    });

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
    }
    return NextResponse.json({ doctor: mapDoctorRow(res.rows[0]) });
  } catch (err) {
    console.error("GET /api/doctors/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load doctor" },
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
    const doctorId = Number(id);
    const db = await getDb();

    const existingRes = await db.execute({
      sql: "SELECT * FROM doctors WHERE id = ?",
      args: [doctorId],
    });

    if (existingRes.rows.length === 0) {
      return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
    }
    const existing = mapDoctorRow(existingRes.rows[0]);

    const body = await req.json();
    const department =
      body.department !== undefined
        ? String(body.department).trim().toLowerCase()
        : existing.department;
    const nameEn =
      body.name_en !== undefined
        ? String(body.name_en).trim()
        : existing.name_en;
    const nameUr =
      body.name_ur !== undefined
        ? String(body.name_ur).trim() || nameEn
        : existing.name_ur;
    const designation =
      body.designation !== undefined
        ? String(body.designation).trim()
        : existing.designation;
    const qualification =
      body.qualification !== undefined
        ? String(body.qualification).trim()
        : existing.qualification;
    const roomNumber =
      body.room_number !== undefined
        ? String(body.room_number).trim()
        : existing.room_number;
    const opdDays = Array.isArray(body.opd_days)
      ? body.opd_days.map(String)
      : existing.opd_days;
    const startTime =
      body.start_time !== undefined
        ? String(body.start_time).trim()
        : existing.start_time;
    const endTime =
      body.end_time !== undefined
        ? String(body.end_time).trim()
        : existing.end_time;
    const active =
      body.active !== undefined ? (body.active ? 1 : 0) : existing.active;

    if (!getDepartmentBySlug(department)) {
      return NextResponse.json(
        { error: "Invalid department" },
        { status: 400 }
      );
    }
    if (!nameEn) {
      return NextResponse.json(
        { error: "Doctor name is required" },
        { status: 400 }
      );
    }
    if (!Array.isArray(opdDays) || opdDays.length === 0) {
      return NextResponse.json(
        { error: "At least one OPD day is required" },
        { status: 400 }
      );
    }
    if (parseTimeToMinutes(endTime) - parseTimeToMinutes(startTime) < 30) {
      return NextResponse.json(
        { error: "End time must be at least 30 minutes after start time" },
        { status: 400 }
      );
    }

    await db.execute({
      sql: `
        UPDATE doctors
        SET department = ?, name_en = ?, name_ur = ?, designation = ?, qualification = ?,
            room_number = ?, opd_days = ?, start_time = ?, end_time = ?, active = ?
        WHERE id = ?
      `,
      args: [
        department,
        nameEn,
        nameUr,
        designation,
        qualification,
        roomNumber,
        JSON.stringify(opdDays),
        startTime,
        endTime,
        active,
        doctorId,
      ],
    });

    const updatedRes = await db.execute({
      sql: "SELECT * FROM doctors WHERE id = ?",
      args: [doctorId],
    });

    return NextResponse.json({ doctor: mapDoctorRow(updatedRes.rows[0]) });
  } catch (err) {
    console.error("PATCH /api/doctors/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update doctor" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isRequestAdmin(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    const doctorId = Number(id);
    const db = await getDb();
    const res = await db.execute({
      sql: "DELETE FROM doctors WHERE id = ?",
      args: [doctorId],
    });
    if (res.rowsAffected === 0) {
      return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/doctors/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete doctor" },
      { status: 500 }
    );
  }
}

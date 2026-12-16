import { NextRequest, NextResponse } from "next/server";
import { InValue } from "@libsql/client";
import { isRequestAdmin } from "@/lib/admin-auth";
import { getDb, mapDoctorRow } from "@/lib/db";
import { getDepartmentBySlug } from "@/lib/departments";
import { parseTimeToMinutes } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const db = await getDb();
    const department = req.nextUrl.searchParams
      .get("department")
      ?.trim()
      .toLowerCase();
    const includeInactive =
      req.nextUrl.searchParams.get("all") === "1" && isRequestAdmin(req);

    let sql = "SELECT * FROM doctors";
    const conditions: string[] = [];
    const args: InValue[] = [];

    if (!includeInactive) {
      conditions.push("active = 1");
    }
    if (department && department !== "all") {
      conditions.push("department = ?");
      args.push(department);
    }

    if (conditions.length > 0) {
      sql += " WHERE " + conditions.join(" AND ");
    }
    sql += " ORDER BY department ASC, id ASC";

    const res = await db.execute({ sql, args });
    return NextResponse.json({ doctors: res.rows.map(mapDoctorRow) });
  } catch (err) {
    console.error("GET /api/doctors error:", err);
    return NextResponse.json(
      { error: "Failed to load doctors" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!isRequestAdmin(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const department = String(body.department || "").trim().toLowerCase();
    const nameEn = String(body.name_en || "").trim();
    const nameUr = String(body.name_ur || "").trim() || nameEn;
    const designation = String(body.designation || "").trim();
    const qualification = String(body.qualification || "").trim();
    const roomNumber = String(body.room_number || "").trim();
    const opdDays = Array.isArray(body.opd_days)
      ? body.opd_days.map(String)
      : [];
    const startTime = String(body.start_time || "").trim();
    const endTime = String(body.end_time || "").trim();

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
    if (opdDays.length === 0) {
      return NextResponse.json(
        { error: "Select at least one weekly OPD day" },
        { status: 400 }
      );
    }
    if (
      !startTime ||
      !endTime ||
      parseTimeToMinutes(endTime) - parseTimeToMinutes(startTime) < 30
    ) {
      return NextResponse.json(
        { error: "End time must be at least 30 minutes after start time" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const info = await db.execute({
      sql: `
        INSERT INTO doctors (department, name_en, name_ur, designation, qualification, room_number, opd_days, start_time, end_time)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      ],
    });

    const created = await db.execute({
      sql: "SELECT * FROM doctors WHERE id = ?",
      args: [Number(info.lastInsertRowid)],
    });

    return NextResponse.json(
      { doctor: mapDoctorRow(created.rows[0]) },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/doctors error:", err);
    return NextResponse.json(
      { error: "Failed to add doctor" },
      { status: 500 }
    );
  }
}

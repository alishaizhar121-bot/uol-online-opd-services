import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { DEPARTMENTS } from "@/lib/departments";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const res = await db.execute(
      "SELECT department, COUNT(*) as count FROM doctors WHERE active = 1 GROUP BY department"
    );

    const countMap = new Map(
      res.rows.map((r) => [String(r.department), Number(r.count)])
    );
    const result = DEPARTMENTS.map((d) => ({
      ...d,
      doctorCount: countMap.get(d.slug) ?? 0,
    }));

    return NextResponse.json({ departments: result });
  } catch (err) {
    console.error("GET /api/departments error:", err);
    return NextResponse.json(
      { error: "Failed to load departments" },
      { status: 500 }
    );
  }
}

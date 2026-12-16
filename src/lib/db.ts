import fs from "node:fs";
import path from "node:path";
import { Client, createClient, InStatement, Row } from "@libsql/client";
import { SEED_DOCTORS } from "./seed-doctors";

export interface DoctorRecord {
  id: number;
  department: string;
  name_en: string;
  name_ur: string;
  designation: string;
  qualification: string;
  room_number: string;
  opd_days: string[];
  start_time: string;
  end_time: string;
  active: number;
  created_at: string;
}

export interface AppointmentRecord {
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
  created_at: string;
  doctor_name_en?: string;
  doctor_name_ur?: string;
  doctor_designation?: string;
  doctor_qualification?: string;
  doctor_room?: string;
}

const globalForDb = globalThis as unknown as {
  __uolOpdLibsqlClient?: Client;
  __uolOpdDbInitPromise?: Promise<void>;
};

function resolveLibsqlClient(): Client {
  const tursoUrl = (process.env.TURSO_DATABASE_URL || "").trim();
  const tursoToken = (process.env.TURSO_AUTH_TOKEN || "").trim() || undefined;

  if (tursoUrl) {
    return createClient({
      url: tursoUrl,
      authToken: tursoToken,
    });
  }

  if (process.env.VERCEL === "1") {
    throw new Error(
      "TURSO_DATABASE_URL environment variable is required when running on Vercel."
    );
  }

  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const localDbPath = path.join(dataDir, "shifaconnect.db").replace(/\\/g, "/");
  return createClient({
    url: `file:${localDbPath}`,
  });
}

async function seedDatabase(client: Client): Promise<void> {
  const countRes = await client.execute(
    "SELECT COUNT(*) as count FROM doctors"
  );
  const count = Number(countRes.rows[0]?.count ?? 0);
  if (count > 0) return;

  const statements: InStatement[] = SEED_DOCTORS.map((doc) => ({
    sql: `
      INSERT INTO doctors (
        department, name_en, name_ur, designation, qualification,
        room_number, opd_days, start_time, end_time
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    args: [
      doc.department,
      doc.name_en,
      doc.name_ur,
      doc.designation,
      doc.qualification,
      doc.room_number,
      JSON.stringify(doc.opd_days),
      doc.start_time,
      doc.end_time,
    ],
  }));

  if (statements.length > 0) {
    await client.batch(statements, "write");
  }
}

async function initializeDatabase(client: Client): Promise<void> {
  await client.batch(
    [
      `
      CREATE TABLE IF NOT EXISTS doctors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        department TEXT NOT NULL,
        name_en TEXT NOT NULL,
        name_ur TEXT NOT NULL,
        designation TEXT NOT NULL DEFAULT '',
        qualification TEXT NOT NULL DEFAULT '',
        room_number TEXT NOT NULL DEFAULT '',
        opd_days TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
      `,
      `
      CREATE TABLE IF NOT EXISTS appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        appointment_code TEXT NOT NULL UNIQUE,
        doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
        department TEXT NOT NULL,
        appointment_date TEXT NOT NULL,
        slot_time TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        patient_phone TEXT NOT NULL,
        patient_cnic TEXT,
        reason TEXT NOT NULL,
        consultation_type TEXT NOT NULL DEFAULT 'in_person',
        video_room_id TEXT,
        patient_joined_at TEXT,
        status TEXT NOT NULL DEFAULT 'confirmed',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
      `,
      `
      CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_slot
      ON appointments (doctor_id, appointment_date, slot_time)
      WHERE status != 'cancelled'
      `,
    ],
    "write"
  );

  // Safe column migrations for existing databases
  const docInfo = await client.execute("PRAGMA table_info(doctors)");
  const docColNames = new Set(docInfo.rows.map((r) => String(r.name)));
  if (!docColNames.has("designation")) {
    await client.execute(
      "ALTER TABLE doctors ADD COLUMN designation TEXT NOT NULL DEFAULT ''"
    );
  }

  const apptInfo = await client.execute("PRAGMA table_info(appointments)");
  const apptColNames = new Set(apptInfo.rows.map((r) => String(r.name)));
  if (!apptColNames.has("consultation_type")) {
    await client.execute(
      "ALTER TABLE appointments ADD COLUMN consultation_type TEXT NOT NULL DEFAULT 'in_person'"
    );
  }
  if (!apptColNames.has("video_room_id")) {
    await client.execute(
      "ALTER TABLE appointments ADD COLUMN video_room_id TEXT"
    );
  }
  if (!apptColNames.has("patient_joined_at")) {
    await client.execute(
      "ALTER TABLE appointments ADD COLUMN patient_joined_at TEXT"
    );
  }

  await seedDatabase(client);
}

/** Return the shared Turso/libSQL client after ensuring schema and seed data exist. */
export async function getDb(): Promise<Client> {
  if (!globalForDb.__uolOpdLibsqlClient) {
    globalForDb.__uolOpdLibsqlClient = resolveLibsqlClient();
  }

  const client = globalForDb.__uolOpdLibsqlClient;

  if (!globalForDb.__uolOpdDbInitPromise) {
    globalForDb.__uolOpdDbInitPromise = initializeDatabase(client).catch(
      (err) => {
        globalForDb.__uolOpdDbInitPromise = undefined;
        throw err;
      }
    );
  }

  await globalForDb.__uolOpdDbInitPromise;
  return client;
}

export function mapDoctorRow(row: Row): DoctorRecord {
  let parsedDays: string[] = [];
  try {
    parsedDays = JSON.parse(String(row.opd_days ?? "[]"));
  } catch {
    parsedDays = [];
  }
  return {
    id: Number(row.id),
    department: String(row.department ?? ""),
    name_en: String(row.name_en ?? ""),
    name_ur: String(row.name_ur ?? ""),
    designation: String(row.designation ?? ""),
    qualification: String(row.qualification ?? ""),
    room_number: String(row.room_number ?? ""),
    opd_days: parsedDays,
    start_time: String(row.start_time ?? ""),
    end_time: String(row.end_time ?? ""),
    active: Number(row.active ?? 1),
    created_at: String(row.created_at ?? ""),
  };
}

export function mapAppointmentRow(row: Row): AppointmentRecord {
  const consultationRaw = String(row.consultation_type ?? "in_person");
  const statusRaw = String(row.status ?? "confirmed");
  return {
    id: Number(row.id),
    appointment_code: String(row.appointment_code ?? ""),
    doctor_id: Number(row.doctor_id),
    department: String(row.department ?? ""),
    appointment_date: String(row.appointment_date ?? ""),
    slot_time: String(row.slot_time ?? ""),
    patient_name: String(row.patient_name ?? ""),
    patient_phone: String(row.patient_phone ?? ""),
    patient_cnic: row.patient_cnic != null ? String(row.patient_cnic) : null,
    reason: String(row.reason ?? ""),
    consultation_type:
      consultationRaw === "online_video" ? "online_video" : "in_person",
    video_room_id:
      row.video_room_id != null ? String(row.video_room_id) : null,
    patient_joined_at:
      row.patient_joined_at != null ? String(row.patient_joined_at) : null,
    status:
      statusRaw === "cancelled" || statusRaw === "completed"
        ? statusRaw
        : "confirmed",
    created_at: String(row.created_at ?? ""),
    doctor_name_en:
      row.doctor_name_en != null ? String(row.doctor_name_en) : undefined,
    doctor_name_ur:
      row.doctor_name_ur != null ? String(row.doctor_name_ur) : undefined,
    doctor_designation:
      row.doctor_designation != null
        ? String(row.doctor_designation)
        : undefined,
    doctor_qualification:
      row.doctor_qualification != null
        ? String(row.doctor_qualification)
        : undefined,
    doctor_room:
      row.doctor_room != null ? String(row.doctor_room) : undefined,
  };
}

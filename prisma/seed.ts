import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error("Set SEED_PASSWORD in .env before seeding");
  if (password === "change-me-before-seeding" || password.length < 10) {
    throw new Error("SEED_PASSWORD must be changed from the example value and be at least 10 characters");
  }
  const passwordHash = await bcrypt.hash(password, 12);

  const users = [
    { name: "Admin", email: "admin@jjcet.ac.in", role: "ADMIN" as const },
    { name: "HOD", email: "hod@jjcet.ac.in", role: "HOD" as const },
    { name: "Faculty One", email: "faculty1@jjcet.ac.in", role: "FACULTY" as const },
    { name: "Faculty Two", email: "faculty2@jjcet.ac.in", role: "FACULTY" as const },
    { name: "TA One", email: "ta1@jjcet.ac.in", role: "FACULTY" as const, designation: "TA" },
  ];
  for (const u of users) {
    await db.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash },
    });
  }

  for (const label of ["II CSE A", "II CSE B", "III CSE A"]) {
    await db.classSection.upsert({ where: { label }, update: {}, create: { label } });
  }
  for (const [code, name] of [
    ["OOSE", "Object Oriented Software Engineering"],
    ["DBMS", "Database Management Systems"],
    ["CN", "Computer Networks"],
    ["OS", "Operating Systems"],
  ]) {
    await db.subject.upsert({ where: { code }, update: {}, create: { code, name } });
  }

  const settings: Record<string, unknown> = {
    reminderTime: "14:30",
    reportTime: "15:30",
    cutoffTime: "15:30",
    hoursPerDay: 8,
    workingDays: [1, 2, 3, 4, 5, 6],
    departmentName: "Department of Information Technology",
    departmentShort: "IT",
    feesNote: "HOD and Class Coordinators are following up the fee's payment.",
    hodEmail: "hod@jjcet.ac.in",
    principalEmail: "",
    adminEmail: "admin@jjcet.ac.in",
    ccList: [],
  };
  for (const [key, value] of Object.entries(settings)) {
    await db.setting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as never },
    });
  }
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });

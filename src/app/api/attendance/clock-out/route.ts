export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";

const clockOutSchema = z.object({
  notes: z.string().max(500).optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = clockOutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const employee = await db.employee.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee record not found" },
        { status: 404 }
      );
    }

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Find today's attendance record
    const attendance = await db.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId: employee.id,
          date: today,
        },
      },
    });

    if (!attendance) {
      return NextResponse.json(
        { error: "No clock-in record found for today. Please clock in first." },
        { status: 400 }
      );
    }

    if (attendance.clockOut) {
      return NextResponse.json(
        { error: "You have already clocked out today" },
        { status: 400 }
      );
    }

    // Calculate hours worked
    const clockIn = attendance.clockIn!;
    const diffMs = now.getTime() - clockIn.getTime();
    const hoursWorked = parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2));

    // Overtime is hours beyond 8
    const overtime = hoursWorked > 8 ? parseFloat((hoursWorked - 8).toFixed(2)) : 0;

    // Determine final status
    let status = attendance.status;
    if (hoursWorked < 4) {
      status = "HALF_DAY";
    }

    const updated = await db.attendance.update({
      where: { id: attendance.id },
      data: {
        clockOut: now,
        hoursWorked,
        overtime,
        status,
        notes: parsed.data.notes
          ? attendance.notes
            ? `${attendance.notes}; ${parsed.data.notes}`
            : parsed.data.notes
          : attendance.notes,
      },
    });

    await logAudit(
      session.user.id,
      "UPDATE",
      "Attendance",
      attendance.id,
      { clockOut: null },
      { clockOut: now.toISOString(), hoursWorked, overtime },
    );

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("POST /api/attendance/clock-out error:", error);
    return NextResponse.json(
      { error: "Failed to clock out" },
      { status: 500 }
    );
  }
}

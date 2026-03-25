export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { hasPermission } from "@/lib/rbac";

const attendanceFilterSchema = z.object({
  employeeId: z.string().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  status: z
    .enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "ON_LEAVE", "HOLIDAY"])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const clockInSchema = z.object({
  notes: z.string().max(500).optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = attendanceFilterSchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { employeeId, startDate, endDate, status, page, pageSize } = parsed.data;

    const where: Record<string, unknown> = {};

    // Role-based access
    if (session.user.role === "EMPLOYEE") {
      const employee = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!employee) {
        return NextResponse.json({ data: [], total: 0, page, pageSize });
      }
      where.employeeId = employee.id;
    } else if (session.user.role === "DEPARTMENT_MANAGER") {
      const manager = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (employeeId) {
        where.employeeId = employeeId;
      } else if (manager) {
        // Show own and team attendance
        const teamIds = await db.employee.findMany({
          where: { managerId: manager.id },
          select: { id: true },
        });
        where.employeeId = {
          in: [manager.id, ...teamIds.map((t) => t.id)],
        };
      }
    } else {
      if (employeeId) where.employeeId = employeeId;
    }

    if (startDate) where.date = { ...(where.date as object || {}), gte: startDate };
    if (endDate) where.date = { ...(where.date as object || {}), lte: endDate };
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      db.attendance.findMany({
        where,
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeId: true,
              department: { select: { name: true } },
            },
          },
        },
        orderBy: { date: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.attendance.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    console.error("GET /api/attendance error:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance records" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = clockInSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const employee = await db.employee.findUnique({
      where: { userId: session.user.id },
      select: { id: true, firstName: true, lastName: true },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee record not found" },
        { status: 404 }
      );
    }

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Check if already clocked in today
    const existing = await db.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId: employee.id,
          date: today,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "You have already clocked in today" },
        { status: 400 }
      );
    }

    // Determine status based on clock-in time (after 9 AM is LATE)
    const hour = now.getHours();
    const status = hour >= 9 ? "LATE" : "PRESENT";

    const ipAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

    const attendance = await db.attendance.create({
      data: {
        employeeId: employee.id,
        date: today,
        clockIn: now,
        status,
        notes: parsed.data.notes,
        ipAddress,
      },
    });

    await logAudit(
      session.user.id,
      "CREATE",
      "Attendance",
      attendance.id,
      null,
      { clockIn: now.toISOString(), status },
    );

    return NextResponse.json({ data: attendance }, { status: 201 });
  } catch (error) {
    console.error("POST /api/attendance error:", error);
    return NextResponse.json(
      { error: "Failed to clock in" },
      { status: 500 }
    );
  }
}

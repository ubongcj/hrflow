export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { hasPermission } from "@/lib/rbac";
import {
  createLeaveRequestSchema,
  leaveFilterSchema,
} from "@/lib/validations/leave";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = leaveFilterSchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { employeeId, leaveType, status, startDate, endDate, page, pageSize } =
      parsed.data;

    const where: Record<string, unknown> = {};

    // Role-based filtering
    if (session.user.role === "EMPLOYEE") {
      // Employees can only see their own leave requests
      const employee = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!employee) {
        return NextResponse.json({ data: [], total: 0, page, pageSize });
      }
      where.employeeId = employee.id;
    } else if (session.user.role === "DEPARTMENT_MANAGER") {
      // Managers see only their team's requests
      const manager = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!manager) {
        return NextResponse.json({ data: [], total: 0, page, pageSize });
      }
      if (employeeId) {
        // If filtering by a specific employee, ensure they are on the manager's team
        where.employeeId = employeeId;
        where.employee = { managerId: manager.id };
      } else {
        where.OR = [
          { employeeId: manager.id },
          { employee: { managerId: manager.id } },
        ];
      }
    } else {
      // HR_ADMIN and SUPER_ADMIN can see all, optionally filtered
      if (employeeId) where.employeeId = employeeId;
    }

    if (leaveType) where.leaveType = leaveType;
    if (status) where.status = status;
    if (startDate) where.startDate = { gte: startDate };
    if (endDate) where.endDate = { lte: endDate };

    const [data, total] = await Promise.all([
      db.leaveRequest.findMany({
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
          approver: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.leaveRequest.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    console.error("GET /api/leave error:", error);
    return NextResponse.json(
      { error: "Failed to fetch leave requests" },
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
    const parsed = createLeaveRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Get the employee record for the current user
    const employee = await db.employee.findUnique({
      where: { userId: session.user.id },
      select: { id: true, firstName: true, lastName: true },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee record not found for current user" },
        { status: 404 }
      );
    }

    // Calculate total days (simple: count calendar days inclusive)
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    const totalDays =
      Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Check leave balance
    const currentYear = new Date().getFullYear();
    const balance = await db.leaveBalance.findUnique({
      where: {
        employeeId_leaveType_year: {
          employeeId: employee.id,
          leaveType: data.leaveType,
          year: currentYear,
        },
      },
    });

    if (balance) {
      const available = balance.entitled + balance.carriedOver - balance.used - balance.pending;
      if (totalDays > available) {
        return NextResponse.json(
          {
            error: `Insufficient leave balance. Available: ${available} days, Requested: ${totalDays} days`,
          },
          { status: 400 }
        );
      }
    }

    // Check for overlapping leave requests
    const overlapping = await db.leaveRequest.findFirst({
      where: {
        employeeId: employee.id,
        status: { notIn: ["REJECTED", "CANCELLED"] },
        OR: [
          {
            startDate: { lte: data.endDate },
            endDate: { gte: data.startDate },
          },
        ],
      },
    });

    if (overlapping) {
      return NextResponse.json(
        { error: "You already have a leave request that overlaps with these dates" },
        { status: 400 }
      );
    }

    // Create the leave request and update pending balance in a transaction
    const leaveRequest = await db.$transaction(async (tx) => {
      const request = await tx.leaveRequest.create({
        data: {
          employeeId: employee.id,
          leaveType: data.leaveType,
          startDate: data.startDate,
          endDate: data.endDate,
          totalDays,
          reason: data.reason,
          attachmentUrl: data.attachmentUrl,
          status: "PENDING",
        },
        include: {
          employee: {
            select: { firstName: true, lastName: true, employeeId: true },
          },
        },
      });

      // Update pending balance
      await tx.leaveBalance.upsert({
        where: {
          employeeId_leaveType_year: {
            employeeId: employee.id,
            leaveType: data.leaveType,
            year: currentYear,
          },
        },
        update: {
          pending: { increment: totalDays },
        },
        create: {
          employeeId: employee.id,
          leaveType: data.leaveType,
          year: currentYear,
          entitled: 0,
          used: 0,
          pending: totalDays,
          carriedOver: 0,
        },
      });

      return request;
    });

    await logAudit(
      session.user.id,
      "CREATE",
      "LeaveRequest",
      leaveRequest.id,
      null,
      {
        leaveType: data.leaveType,
        startDate: data.startDate.toISOString(),
        endDate: data.endDate.toISOString(),
        totalDays,
      },
    );

    return NextResponse.json({ data: leaveRequest }, { status: 201 });
  } catch (error) {
    console.error("POST /api/leave error:", error);
    return NextResponse.json(
      { error: "Failed to create leave request" },
      { status: 500 }
    );
  }
}

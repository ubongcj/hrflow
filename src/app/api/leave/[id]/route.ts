export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { hasPermission } from "@/lib/rbac";

type RouteContext = { params: Promise<{ id: string }> };

const updateLeaveStatusSchema = z.object({
  status: z.enum(["MANAGER_APPROVED", "HR_APPROVED", "REJECTED"]),
  approverNote: z.string().max(1000).optional().nullable(),
});

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    const leaveRequest = await db.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            userId: true,
            firstName: true,
            lastName: true,
            employeeId: true,
            managerId: true,
            department: { select: { name: true } },
          },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!leaveRequest) {
      return NextResponse.json({ error: "Leave request not found" }, { status: 404 });
    }

    // Employees can only view their own requests
    if (
      session.user.role === "EMPLOYEE" &&
      leaveRequest.employee.userId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Managers can only view their team's requests
    if (session.user.role === "DEPARTMENT_MANAGER") {
      const manager = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (
        manager &&
        leaveRequest.employee.managerId !== manager.id &&
        leaveRequest.employee.userId !== session.user.id
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    return NextResponse.json({ data: leaveRequest });
  } catch (error) {
    console.error("GET /api/leave/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch leave request" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "approve_leave")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateLeaveStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { status, approverNote } = parsed.data;

    const leaveRequest = await db.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: { select: { id: true, managerId: true, userId: true } },
      },
    });

    if (!leaveRequest) {
      return NextResponse.json({ error: "Leave request not found" }, { status: 404 });
    }

    // Get the approver's employee record
    const approver = await db.employee.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });

    // Validate status transitions
    if (session.user.role === "DEPARTMENT_MANAGER") {
      // Manager can only approve PENDING requests and must be the employee's manager
      if (leaveRequest.status !== "PENDING") {
        return NextResponse.json(
          { error: "Only pending requests can be approved by a manager" },
          { status: 400 }
        );
      }
      if (
        approver &&
        leaveRequest.employee.managerId !== approver.id
      ) {
        return NextResponse.json(
          { error: "You can only approve requests from your direct reports" },
          { status: 403 }
        );
      }
      if (status !== "MANAGER_APPROVED" && status !== "REJECTED") {
        return NextResponse.json(
          { error: "Managers can only set status to MANAGER_APPROVED or REJECTED" },
          { status: 400 }
        );
      }
    }

    if (
      status === "HR_APPROVED" &&
      !["SUPER_ADMIN", "HR_ADMIN"].includes(session.user.role)
    ) {
      return NextResponse.json(
        { error: "Only HR can give final approval" },
        { status: 403 }
      );
    }

    if (
      status === "HR_APPROVED" &&
      leaveRequest.status !== "MANAGER_APPROVED" &&
      leaveRequest.status !== "PENDING"
    ) {
      return NextResponse.json(
        { error: "Leave request must be manager-approved or pending before HR approval" },
        { status: 400 }
      );
    }

    const currentYear = new Date().getFullYear();

    const updated = await db.$transaction(async (tx) => {
      const result = await tx.leaveRequest.update({
        where: { id },
        data: {
          status,
          approverId: approver?.id,
          approverNote,
          approvedAt: status !== "REJECTED" ? new Date() : null,
        },
        include: {
          employee: {
            select: { firstName: true, lastName: true, employeeId: true },
          },
        },
      });

      // On final approval (HR_APPROVED), move days from pending to used
      if (status === "HR_APPROVED") {
        await tx.leaveBalance.upsert({
          where: {
            employeeId_leaveType_year: {
              employeeId: leaveRequest.employeeId,
              leaveType: leaveRequest.leaveType,
              year: currentYear,
            },
          },
          update: {
            used: { increment: leaveRequest.totalDays },
            pending: { decrement: leaveRequest.totalDays },
          },
          create: {
            employeeId: leaveRequest.employeeId,
            leaveType: leaveRequest.leaveType,
            year: currentYear,
            entitled: 0,
            used: leaveRequest.totalDays,
            pending: 0,
            carriedOver: 0,
          },
        });
      }

      // On rejection, remove from pending
      if (status === "REJECTED") {
        await tx.leaveBalance.update({
          where: {
            employeeId_leaveType_year: {
              employeeId: leaveRequest.employeeId,
              leaveType: leaveRequest.leaveType,
              year: currentYear,
            },
          },
          data: {
            pending: { decrement: leaveRequest.totalDays },
          },
        }).catch(() => {
          // Balance record may not exist; ignore
        });
      }

      return result;
    });

    const auditAction = status === "REJECTED" ? "REJECT" as const : "APPROVE" as const;
    await logAudit(
      session.user.id,
      auditAction,
      "LeaveRequest",
      id,
      { status: leaveRequest.status },
      { status, approverNote },
    );

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PUT /api/leave/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update leave request" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    const leaveRequest = await db.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: { select: { id: true, userId: true } },
      },
    });

    if (!leaveRequest) {
      return NextResponse.json({ error: "Leave request not found" }, { status: 404 });
    }

    // Only the requesting employee or HR/Admin can cancel
    if (
      leaveRequest.employee.userId !== session.user.id &&
      !hasPermission(session.user.role, "manage_leave")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (leaveRequest.status !== "PENDING") {
      return NextResponse.json(
        { error: "Only pending leave requests can be cancelled" },
        { status: 400 }
      );
    }

    const currentYear = new Date().getFullYear();

    await db.$transaction(async (tx) => {
      await tx.leaveRequest.update({
        where: { id },
        data: { status: "CANCELLED" },
      });

      // Remove from pending balance
      await tx.leaveBalance.update({
        where: {
          employeeId_leaveType_year: {
            employeeId: leaveRequest.employeeId,
            leaveType: leaveRequest.leaveType,
            year: currentYear,
          },
        },
        data: {
          pending: { decrement: leaveRequest.totalDays },
        },
      }).catch(() => {
        // Balance record may not exist
      });
    });

    await logAudit(
      session.user.id,
      "UPDATE",
      "LeaveRequest",
      id,
      { status: leaveRequest.status },
      { status: "CANCELLED" },
    );

    return NextResponse.json({ message: "Leave request cancelled successfully" });
  } catch (error) {
    console.error("DELETE /api/leave/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to cancel leave request" },
      { status: 500 }
    );
  }
}

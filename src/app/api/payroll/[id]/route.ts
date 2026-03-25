export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { z } from "zod";

type RouteContext = { params: Promise<{ id: string }> };

const updatePayrollRunSchema = z.object({
  notes: z.string().max(1000).optional().nullable(),
  payDate: z.coerce.date().optional(),
});

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    const payrollRun = await db.payrollRun.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            employee: {
              select: {
                id: true,
                employeeId: true,
                firstName: true,
                lastName: true,
                workEmail: true,
                department: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { employee: { lastName: "asc" } },
        },
      },
    });

    if (!payrollRun) {
      return NextResponse.json(
        { error: "Payroll run not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: payrollRun });
  } catch (error) {
    console.error("[GET /api/payroll/[id]]", error);
    return NextResponse.json(
      { error: "Internal server error" },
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

    const { id } = await context.params;
    const body = await request.json();
    const data = updatePayrollRunSchema.parse(body);

    const existing = await db.payrollRun.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Payroll run not found" },
        { status: 404 }
      );
    }

    if (existing.status === "PAID") {
      return NextResponse.json(
        { error: "Cannot modify a paid payroll run" },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.payDate !== undefined) updateData.payDate = data.payDate;

    const payrollRun = await db.payrollRun.update({
      where: { id },
      data: updateData,
    });

    await logAudit({
      userId: session.user.id,
      action: "UPDATE",
      entity: "PayrollRun",
      entityId: id,
      oldValues: { notes: existing.notes, payDate: existing.payDate?.toISOString() },
      newValues: updateData,
    });

    return NextResponse.json({ data: payrollRun });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[PUT /api/payroll/[id]]", error);
    return NextResponse.json(
      { error: "Internal server error" },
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

    const existing = await db.payrollRun.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Payroll run not found" },
        { status: 404 }
      );
    }

    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Only DRAFT payroll runs can be deleted" },
        { status: 400 }
      );
    }

    await db.payrollRun.delete({ where: { id } });

    await logAudit({
      userId: session.user.id,
      action: "DELETE",
      entity: "PayrollRun",
      entityId: id,
      oldValues: { period: existing.period, status: existing.status },
    });

    return NextResponse.json({ message: "Payroll run deleted successfully" });
  } catch (error) {
    console.error("[DELETE /api/payroll/[id]]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

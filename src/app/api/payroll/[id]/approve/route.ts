export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    const payrollRun = await db.payrollRun.findUnique({ where: { id } });
    if (!payrollRun) {
      return NextResponse.json(
        { error: "Payroll run not found" },
        { status: 404 }
      );
    }

    if (payrollRun.status !== "COMPLETED") {
      return NextResponse.json(
        {
          error: `Cannot approve payroll run with status: ${payrollRun.status}. Must be COMPLETED (processed first).`,
        },
        { status: 400 }
      );
    }

    // Ensure the approver is not the same person who processed it
    if (payrollRun.processedBy === session.user.id) {
      return NextResponse.json(
        { error: "The person who processed the payroll cannot also approve it" },
        { status: 403 }
      );
    }

    const updated = await db.payrollRun.update({
      where: { id },
      data: {
        approvedBy: session.user.id,
        approvedAt: new Date(),
      },
    });

    await logAudit({
      userId: session.user.id,
      action: "APPROVE",
      entity: "PayrollRun",
      entityId: id,
      newValues: {
        period: payrollRun.period,
        approvedBy: session.user.id,
        approvedAt: new Date().toISOString(),
      },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("[POST /api/payroll/[id]/approve]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

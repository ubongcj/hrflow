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

    const payrollRun = await db.payrollRun.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            employee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                workEmail: true,
                userId: true,
              },
            },
          },
        },
      },
    });

    if (!payrollRun) {
      return NextResponse.json(
        { error: "Payroll run not found" },
        { status: 404 }
      );
    }

    if (payrollRun.status !== "COMPLETED") {
      return NextResponse.json(
        {
          error: `Cannot disburse payroll with status: ${payrollRun.status}. Must be COMPLETED and approved.`,
        },
        { status: 400 }
      );
    }

    if (!payrollRun.approvedBy) {
      return NextResponse.json(
        { error: "Payroll must be approved before disbursement" },
        { status: 400 }
      );
    }

    // Simulate Paystack bulk transfer
    // In production, this would call the Paystack Transfer API
    const disbursementResults = [];
    const now = new Date();

    for (const item of payrollRun.items) {
      // Paystack transfer simulation
      const transferResult = {
        employeeId: item.employeeId,
        amount: item.netPay,
        bankName: item.bankName,
        bankAccountNo: item.bankAccountNo,
        reference: `PAY-${payrollRun.period}-${item.employeeId}-${Date.now().toString(36)}`,
        status: "success" as const,
        transferredAt: now,
      };

      disbursementResults.push(transferResult);
    }

    // Update all payroll items with disbursement timestamp
    await db.payrollItem.updateMany({
      where: { payrollRunId: id },
      data: { disbursedAt: now },
    });

    // Update payroll run status to PAID
    const updatedRun = await db.payrollRun.update({
      where: { id },
      data: { status: "PAID" },
    });

    // Send payslip notifications to all employees
    const notifications = payrollRun.items
      .filter((item) => item.employee.userId)
      .map((item) => ({
        userId: item.employee.userId,
        type: "PAYSLIP_AVAILABLE" as const,
        title: "Payslip Available",
        message: `Your payslip for ${payrollRun.period} is now available.`,
        link: `/payslips/${item.id}`,
      }));

    if (notifications.length > 0) {
      await db.notification.createMany({ data: notifications });
    }

    await logAudit({
      userId: session.user.id,
      action: "RUN_PAYROLL",
      entity: "PayrollRun",
      entityId: id,
      newValues: {
        action: "disburse",
        period: payrollRun.period,
        status: "PAID",
        employeeCount: payrollRun.items.length,
        totalDisbursed: payrollRun.totalNet,
      },
    });

    return NextResponse.json({
      data: updatedRun,
      disbursement: {
        total: disbursementResults.length,
        successful: disbursementResults.filter((r) => r.status === "success").length,
        totalAmount: payrollRun.totalNet,
        results: disbursementResults,
      },
    });
  } catch (error) {
    console.error("[POST /api/payroll/[id]/disburse]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

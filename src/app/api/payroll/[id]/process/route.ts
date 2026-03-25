export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { processPayrollForEmployee } from "@/lib/services/payroll-calculator";
import type { PayrollEmployeeInput, PayrollSettings } from "@/lib/services/payroll-calculator";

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
      include: { items: true },
    });

    if (!payrollRun) {
      return NextResponse.json(
        { error: "Payroll run not found" },
        { status: 404 }
      );
    }

    if (payrollRun.status !== "DRAFT") {
      return NextResponse.json(
        { error: `Cannot process payroll run with status: ${payrollRun.status}. Must be DRAFT.` },
        { status: 400 }
      );
    }

    // If items already exist from a previous partial run, delete them
    if (payrollRun.items.length > 0) {
      await db.payrollItem.deleteMany({
        where: { payrollRunId: id },
      });
    }

    // Set status to PROCESSING
    await db.payrollRun.update({
      where: { id },
      data: { status: "PROCESSING" },
    });

    try {
      // Fetch all active employees
      const employees = await db.employee.findMany({
        where: { employmentStatus: "ACTIVE" },
        select: {
          id: true,
          employeeId: true,
          firstName: true,
          lastName: true,
          basicSalary: true,
          housingAllowance: true,
          transportAllowance: true,
          medicalAllowance: true,
          otherAllowances: true,
          bankName: true,
          bankAccountNo: true,
          bankSortCode: true,
        },
      });

      if (employees.length === 0) {
        await db.payrollRun.update({
          where: { id },
          data: { status: "DRAFT" },
        });
        return NextResponse.json(
          { error: "No active employees found to process payroll" },
          { status: 400 }
        );
      }

      // Fetch payroll settings
      const company = await db.company.findFirst({
        include: { payrollSettings: true },
      });

      const settings: PayrollSettings = {
        pensionRate: company?.payrollSettings?.pensionRate ?? 8.0,
        employerPensionRate: company?.payrollSettings?.employerPensionRate ?? 10.0,
        nhfRate: company?.payrollSettings?.nhfRate ?? 2.5,
        nhisRate: company?.payrollSettings?.nhisRate ?? 5.0,
        overtimeMultiplier: company?.payrollSettings?.overtimeMultiplier ?? 1.5,
      };

      // Process each employee
      let totalGross = 0;
      let totalNet = 0;
      let totalTax = 0;
      let totalPension = 0;
      let totalNhf = 0;
      let totalNhis = 0;

      const payrollItems = [];

      for (const emp of employees) {
        // Check for active loans
        const activeLoans = await db.loan.findMany({
          where: {
            employeeId: emp.id,
            isActive: true,
            remainingBal: { gt: 0 },
          },
        });

        const loanDeduction = activeLoans.reduce(
          (sum, loan) => sum + Math.min(loan.monthlyRepay, loan.remainingBal),
          0
        );

        // Parse otherAllowances - it could be JSON or a number
        let otherAllowancesTotal = 0;
        if (emp.otherAllowances) {
          if (typeof emp.otherAllowances === "number") {
            otherAllowancesTotal = emp.otherAllowances;
          } else if (typeof emp.otherAllowances === "object") {
            const allowances = emp.otherAllowances as Record<string, number>;
            otherAllowancesTotal = Object.values(allowances).reduce(
              (sum, val) => sum + (typeof val === "number" ? val : 0),
              0
            );
          }
        }

        const employeeInput: PayrollEmployeeInput = {
          id: emp.id,
          employeeId: emp.employeeId,
          firstName: emp.firstName,
          lastName: emp.lastName,
          basicSalary: emp.basicSalary,
          housingAllowance: emp.housingAllowance,
          transportAllowance: emp.transportAllowance,
          medicalAllowance: emp.medicalAllowance,
          otherAllowances: otherAllowancesTotal,
          bankName: emp.bankName,
          bankAccountNo: emp.bankAccountNo,
          bankSortCode: emp.bankSortCode,
        };

        const result = processPayrollForEmployee(employeeInput, settings, {
          loanDeduction,
        });

        payrollItems.push({
          payrollRunId: id,
          employeeId: emp.id,
          basicSalary: result.basicSalary,
          housingAllowance: result.housingAllowance,
          transportAllowance: result.transportAllowance,
          medicalAllowance: result.medicalAllowance,
          otherAllowances: result.otherAllowances,
          overtime: result.overtime,
          grossPay: result.grossPay,
          taxableIncome: result.taxableIncome,
          paye: result.paye,
          pension: result.pension,
          employerPension: result.employerPension,
          nhf: result.nhf,
          nhis: result.nhis,
          otherDeductions: result.otherDeductions,
          loanDeduction: result.loanDeduction,
          totalDeductions: result.totalDeductions,
          netPay: result.netPay,
          bankName: result.bankName,
          bankAccountNo: result.bankAccountNo,
          bankSortCode: result.bankSortCode,
        });

        // Update loan balances
        for (const loan of activeLoans) {
          const deductionForLoan = Math.min(loan.monthlyRepay, loan.remainingBal);
          const newRepaid = loan.totalRepaid + deductionForLoan;
          const newRemaining = loan.remainingBal - deductionForLoan;

          await db.loan.update({
            where: { id: loan.id },
            data: {
              totalRepaid: newRepaid,
              remainingBal: Math.max(0, newRemaining),
              isActive: newRemaining > 0,
            },
          });
        }

        totalGross += result.grossPay;
        totalNet += result.netPay;
        totalTax += result.paye;
        totalPension += result.pension;
        totalNhf += result.nhf;
        totalNhis += result.nhis;
      }

      // Batch create all payroll items
      await db.payrollItem.createMany({
        data: payrollItems,
      });

      // Update PayrollRun totals and status
      const updatedRun = await db.payrollRun.update({
        where: { id },
        data: {
          status: "COMPLETED",
          totalGross: Math.round(totalGross * 100) / 100,
          totalNet: Math.round(totalNet * 100) / 100,
          totalTax: Math.round(totalTax * 100) / 100,
          totalPension: Math.round(totalPension * 100) / 100,
          totalNhf: Math.round(totalNhf * 100) / 100,
          totalNhis: Math.round(totalNhis * 100) / 100,
          employeeCount: employees.length,
          processedBy: session.user.id,
          processedAt: new Date(),
        },
      });

      await logAudit({
        userId: session.user.id,
        action: "RUN_PAYROLL",
        entity: "PayrollRun",
        entityId: id,
        newValues: {
          period: payrollRun.period,
          employeeCount: employees.length,
          totalGross: Math.round(totalGross * 100) / 100,
          totalNet: Math.round(totalNet * 100) / 100,
        },
      });

      return NextResponse.json({
        data: updatedRun,
        summary: {
          employeeCount: employees.length,
          totalGross: Math.round(totalGross * 100) / 100,
          totalNet: Math.round(totalNet * 100) / 100,
          totalTax: Math.round(totalTax * 100) / 100,
          totalPension: Math.round(totalPension * 100) / 100,
          totalNhf: Math.round(totalNhf * 100) / 100,
          totalNhis: Math.round(totalNhis * 100) / 100,
        },
      });
    } catch (processingError) {
      // Revert status on failure
      await db.payrollRun.update({
        where: { id },
        data: { status: "DRAFT" },
      });
      throw processingError;
    }
  } catch (error) {
    console.error("[POST /api/payroll/[id]/process]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

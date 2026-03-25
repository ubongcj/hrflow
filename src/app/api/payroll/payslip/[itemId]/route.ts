export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

type RouteContext = { params: Promise<{ itemId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { itemId } = await context.params;

    const payrollItem = await db.payrollItem.findUnique({
      where: { id: itemId },
      include: {
        payrollRun: {
          select: {
            id: true,
            period: true,
            startDate: true,
            endDate: true,
            payDate: true,
            status: true,
          },
        },
        employee: {
          select: {
            id: true,
            employeeId: true,
            firstName: true,
            lastName: true,
            middleName: true,
            workEmail: true,
            phone: true,
            department: { select: { id: true, name: true } },
            position: { select: { id: true, title: true } },
            employmentType: true,
            hireDate: true,
            bankName: true,
            bankAccountNo: true,
            taxId: true,
            pensionId: true,
            nhfId: true,
            nhisId: true,
            userId: true,
          },
        },
      },
    });

    if (!payrollItem) {
      return NextResponse.json(
        { error: "Payslip not found" },
        { status: 404 }
      );
    }

    // Employees can only view their own payslips
    if (session.user.role === "EMPLOYEE") {
      if (payrollItem.employee.userId !== session.user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    // Fetch company info for the payslip header
    const company = await db.company.findFirst({
      select: {
        name: true,
        logo: true,
        address: true,
        city: true,
        state: true,
        country: true,
        email: true,
        phone: true,
        website: true,
        taxId: true,
        registrationNo: true,
        currency: true,
      },
    });

    const payslip = {
      company: company ?? {
        name: "HRFlow Company",
        currency: "NGN",
      },
      employee: {
        id: payrollItem.employee.employeeId,
        name: [
          payrollItem.employee.firstName,
          payrollItem.employee.middleName,
          payrollItem.employee.lastName,
        ]
          .filter(Boolean)
          .join(" "),
        email: payrollItem.employee.workEmail,
        phone: payrollItem.employee.phone,
        department: payrollItem.employee.department?.name ?? "N/A",
        position: payrollItem.employee.position?.title ?? "N/A",
        employmentType: payrollItem.employee.employmentType,
        hireDate: payrollItem.employee.hireDate,
        bankName: payrollItem.employee.bankName,
        bankAccountNo: payrollItem.employee.bankAccountNo,
        taxId: payrollItem.employee.taxId,
        pensionId: payrollItem.employee.pensionId,
      },
      payPeriod: {
        period: payrollItem.payrollRun.period,
        startDate: payrollItem.payrollRun.startDate,
        endDate: payrollItem.payrollRun.endDate,
        payDate: payrollItem.payrollRun.payDate,
      },
      earnings: {
        basicSalary: payrollItem.basicSalary,
        housingAllowance: payrollItem.housingAllowance,
        transportAllowance: payrollItem.transportAllowance,
        medicalAllowance: payrollItem.medicalAllowance,
        otherAllowances: payrollItem.otherAllowances,
        overtime: payrollItem.overtime,
        grossPay: payrollItem.grossPay,
      },
      deductions: {
        paye: payrollItem.paye,
        pension: payrollItem.pension,
        nhf: payrollItem.nhf,
        nhis: payrollItem.nhis,
        loanDeduction: payrollItem.loanDeduction,
        otherDeductions: payrollItem.otherDeductions,
        totalDeductions: payrollItem.totalDeductions,
      },
      taxableIncome: payrollItem.taxableIncome,
      employerPension: payrollItem.employerPension,
      netPay: payrollItem.netPay,
      disbursedAt: payrollItem.disbursedAt,
    };

    return NextResponse.json({ data: payslip });
  } catch (error) {
    console.error("[GET /api/payroll/payslip/[itemId]]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

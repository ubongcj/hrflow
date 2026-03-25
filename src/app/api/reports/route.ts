export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const type = searchParams.get("type");

    if (!type) {
      return NextResponse.json(
        { error: "Report type is required. Supported: headcount, payroll-summary, leave-summary, turnover, recruitment-funnel, gender-distribution" },
        { status: 400 }
      );
    }

    switch (type) {
      case "headcount":
        return NextResponse.json({ data: await getHeadcountReport() });

      case "payroll-summary":
        return NextResponse.json({
          data: await getPayrollSummaryReport(searchParams.get("period") ?? undefined),
        });

      case "leave-summary":
        return NextResponse.json({
          data: await getLeaveSummaryReport(
            searchParams.get("departmentId") ?? undefined
          ),
        });

      case "turnover":
        return NextResponse.json({
          data: await getTurnoverReport(searchParams.get("year") ?? undefined),
        });

      case "recruitment-funnel":
        return NextResponse.json({ data: await getRecruitmentFunnelReport() });

      case "gender-distribution":
        return NextResponse.json({ data: await getGenderDistributionReport() });

      default:
        return NextResponse.json(
          { error: `Unknown report type: ${type}` },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error("[GET /api/reports]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// -- Report Functions --

async function getHeadcountReport() {
  // By department
  const byDepartment = await db.employee.groupBy({
    by: ["departmentId"],
    _count: { id: true },
    where: { employmentStatus: { notIn: ["TERMINATED", "RESIGNED", "RETIRED"] } },
  });

  const departments = await db.department.findMany({
    select: { id: true, name: true },
  });

  const deptMap = new Map(departments.map((d) => [d.id, d.name]));

  const departmentData = byDepartment.map((g) => ({
    departmentId: g.departmentId,
    departmentName: deptMap.get(g.departmentId) ?? "Unknown",
    count: g._count.id,
  }));

  // By status
  const byStatus = await db.employee.groupBy({
    by: ["employmentStatus"],
    _count: { id: true },
  });

  const statusData = byStatus.map((g) => ({
    status: g.employmentStatus,
    count: g._count.id,
  }));

  // By employment type
  const byType = await db.employee.groupBy({
    by: ["employmentType"],
    _count: { id: true },
    where: { employmentStatus: { notIn: ["TERMINATED", "RESIGNED", "RETIRED"] } },
  });

  const typeData = byType.map((g) => ({
    type: g.employmentType,
    count: g._count.id,
  }));

  const totalActive = await db.employee.count({
    where: { employmentStatus: "ACTIVE" },
  });

  const totalAll = await db.employee.count();

  return {
    totalActive,
    totalAll,
    byDepartment: departmentData,
    byStatus: statusData,
    byEmploymentType: typeData,
  };
}

async function getPayrollSummaryReport(period?: string) {
  const where = period ? { period } : {};

  const payrollRuns = await db.payrollRun.findMany({
    where,
    select: {
      id: true,
      period: true,
      status: true,
      totalGross: true,
      totalNet: true,
      totalTax: true,
      totalPension: true,
      totalNhf: true,
      totalNhis: true,
      employeeCount: true,
      payDate: true,
    },
    orderBy: { period: "desc" },
    take: 12,
  });

  const totals = payrollRuns.reduce(
    (acc, run) => {
      if (run.status === "PAID" || run.status === "COMPLETED") {
        acc.totalGross += run.totalGross;
        acc.totalNet += run.totalNet;
        acc.totalTax += run.totalTax;
        acc.totalPension += run.totalPension;
        acc.totalNhf += run.totalNhf;
        acc.totalNhis += run.totalNhis;
      }
      return acc;
    },
    { totalGross: 0, totalNet: 0, totalTax: 0, totalPension: 0, totalNhf: 0, totalNhis: 0 }
  );

  return {
    runs: payrollRuns,
    totals: {
      totalGross: Math.round(totals.totalGross * 100) / 100,
      totalNet: Math.round(totals.totalNet * 100) / 100,
      totalTax: Math.round(totals.totalTax * 100) / 100,
      totalPension: Math.round(totals.totalPension * 100) / 100,
      totalNhf: Math.round(totals.totalNhf * 100) / 100,
      totalNhis: Math.round(totals.totalNhis * 100) / 100,
    },
  };
}

async function getLeaveSummaryReport(departmentId?: string) {
  const currentYear = new Date().getFullYear();

  // By leave type
  const leavesByType = await db.leaveRequest.groupBy({
    by: ["leaveType"],
    _count: { id: true },
    _sum: { totalDays: true },
    where: {
      status: { in: ["MANAGER_APPROVED", "HR_APPROVED"] },
      startDate: { gte: new Date(`${currentYear}-01-01`) },
      ...(departmentId
        ? { employee: { departmentId } }
        : {}),
    },
  });

  const byType = leavesByType.map((g) => ({
    leaveType: g.leaveType,
    count: g._count.id,
    totalDays: g._sum.totalDays ?? 0,
  }));

  // By status (all)
  const leavesByStatus = await db.leaveRequest.groupBy({
    by: ["status"],
    _count: { id: true },
    where: {
      startDate: { gte: new Date(`${currentYear}-01-01`) },
      ...(departmentId
        ? { employee: { departmentId } }
        : {}),
    },
  });

  const byStatus = leavesByStatus.map((g) => ({
    status: g.status,
    count: g._count.id,
  }));

  // By department
  const departments = await db.department.findMany({
    select: { id: true, name: true },
  });

  const byDepartment = [];
  for (const dept of departments) {
    const count = await db.leaveRequest.count({
      where: {
        status: { in: ["MANAGER_APPROVED", "HR_APPROVED"] },
        startDate: { gte: new Date(`${currentYear}-01-01`) },
        employee: { departmentId: dept.id },
      },
    });
    if (count > 0) {
      byDepartment.push({ departmentId: dept.id, departmentName: dept.name, count });
    }
  }

  return {
    year: currentYear,
    byType,
    byStatus,
    byDepartment,
  };
}

async function getTurnoverReport(year?: string) {
  const targetYear = year ? parseInt(year) : new Date().getFullYear();
  const startOfYear = new Date(`${targetYear}-01-01`);
  const endOfYear = new Date(`${targetYear}-12-31T23:59:59.999Z`);

  // Employees who left during the year
  const terminations = await db.employee.count({
    where: {
      terminationDate: { gte: startOfYear, lte: endOfYear },
      employmentStatus: { in: ["TERMINATED", "RESIGNED"] },
    },
  });

  const resignations = await db.employee.count({
    where: {
      terminationDate: { gte: startOfYear, lte: endOfYear },
      employmentStatus: "RESIGNED",
    },
  });

  const involuntary = await db.employee.count({
    where: {
      terminationDate: { gte: startOfYear, lte: endOfYear },
      employmentStatus: "TERMINATED",
    },
  });

  // New hires during the year
  const newHires = await db.employee.count({
    where: {
      hireDate: { gte: startOfYear, lte: endOfYear },
    },
  });

  // Average headcount (beginning + end / 2)
  const startCount = await db.employee.count({
    where: {
      hireDate: { lte: startOfYear },
      OR: [
        { terminationDate: null },
        { terminationDate: { gt: startOfYear } },
      ],
    },
  });

  const endCount = await db.employee.count({
    where: {
      hireDate: { lte: endOfYear },
      OR: [
        { terminationDate: null },
        { terminationDate: { gt: endOfYear } },
      ],
    },
  });

  const avgHeadcount = (startCount + endCount) / 2;
  const turnoverRate = avgHeadcount > 0
    ? Math.round((terminations / avgHeadcount) * 10000) / 100
    : 0;

  // Monthly breakdown
  const monthlyTurnover = [];
  for (let month = 0; month < 12; month++) {
    const monthStart = new Date(targetYear, month, 1);
    const monthEnd = new Date(targetYear, month + 1, 0, 23, 59, 59, 999);

    const exits = await db.employee.count({
      where: {
        terminationDate: { gte: monthStart, lte: monthEnd },
        employmentStatus: { in: ["TERMINATED", "RESIGNED"] },
      },
    });

    const hires = await db.employee.count({
      where: { hireDate: { gte: monthStart, lte: monthEnd } },
    });

    monthlyTurnover.push({
      month: monthStart.toLocaleString("default", { month: "short" }),
      exits,
      hires,
    });
  }

  return {
    year: targetYear,
    totalTerminations: terminations,
    resignations,
    involuntaryTerminations: involuntary,
    newHires,
    averageHeadcount: Math.round(avgHeadcount),
    turnoverRate,
    monthly: monthlyTurnover,
  };
}

async function getRecruitmentFunnelReport() {
  const stages = ["NEW", "SCREENED", "INTERVIEW", "OFFER", "HIRED", "REJECTED", "WITHDRAWN"] as const;

  const byStageCounts = await db.application.groupBy({
    by: ["stage"],
    _count: { id: true },
  });

  const stageMap = new Map(byStageCounts.map((g) => [g.stage, g._count.id]));

  const funnel = stages.map((stage) => ({
    stage,
    count: stageMap.get(stage) ?? 0,
  }));

  // By job
  const topJobs = await db.application.groupBy({
    by: ["jobId"],
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 10,
  });

  const jobIds = topJobs.map((j) => j.jobId);
  const jobs = await db.job.findMany({
    where: { id: { in: jobIds } },
    select: { id: true, title: true, status: true },
  });

  const jobMap = new Map(jobs.map((j) => [j.id, j]));

  const byJob = topJobs.map((j) => ({
    jobId: j.jobId,
    jobTitle: jobMap.get(j.jobId)?.title ?? "Unknown",
    jobStatus: jobMap.get(j.jobId)?.status ?? "UNKNOWN",
    applicationCount: j._count.id,
  }));

  const totalApplications = await db.application.count();
  const totalHired = stageMap.get("HIRED") ?? 0;
  const conversionRate = totalApplications > 0
    ? Math.round((totalHired / totalApplications) * 10000) / 100
    : 0;

  return {
    funnel,
    byJob,
    totalApplications,
    totalHired,
    conversionRate,
  };
}

async function getGenderDistributionReport() {
  const byGender = await db.employee.groupBy({
    by: ["gender"],
    _count: { id: true },
    where: { employmentStatus: { notIn: ["TERMINATED", "RESIGNED", "RETIRED"] } },
  });

  const total = byGender.reduce((sum, g) => sum + g._count.id, 0);

  const distribution = byGender.map((g) => ({
    gender: g.gender ?? "NOT_SPECIFIED",
    count: g._count.id,
    percentage: total > 0 ? Math.round((g._count.id / total) * 10000) / 100 : 0,
  }));

  // By department and gender
  const departments = await db.department.findMany({
    select: { id: true, name: true },
  });

  const byDepartment = [];
  for (const dept of departments) {
    const deptGender = await db.employee.groupBy({
      by: ["gender"],
      _count: { id: true },
      where: {
        departmentId: dept.id,
        employmentStatus: { notIn: ["TERMINATED", "RESIGNED", "RETIRED"] },
      },
    });

    if (deptGender.length > 0) {
      byDepartment.push({
        departmentId: dept.id,
        departmentName: dept.name,
        distribution: deptGender.map((g) => ({
          gender: g.gender ?? "NOT_SPECIFIED",
          count: g._count.id,
        })),
      });
    }
  }

  return {
    total,
    distribution,
    byDepartment,
  };
}

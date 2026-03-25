export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { runPayrollSchema, payrollFilterSchema } from "@/lib/validations/payroll";
import type { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;

    const params = payrollFilterSchema.parse({
      period: searchParams.get("period") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      startDate: searchParams.get("startDate") ?? undefined,
      endDate: searchParams.get("endDate") ?? undefined,
      page: searchParams.get("page") ?? 1,
      pageSize: searchParams.get("pageSize") ?? 20,
      sortBy: searchParams.get("sortBy") ?? "createdAt",
      sortOrder: searchParams.get("sortOrder") ?? "desc",
    });

    const where: Prisma.PayrollRunWhereInput = {};

    if (params.status) {
      where.status = params.status;
    }

    if (params.period) {
      where.period = params.period;
    }

    if (params.startDate || params.endDate) {
      where.payDate = {};
      if (params.startDate) {
        where.payDate.gte = params.startDate;
      }
      if (params.endDate) {
        where.payDate.lte = params.endDate;
      }
    }

    const skip = (params.page - 1) * params.pageSize;

    const [runs, total] = await Promise.all([
      db.payrollRun.findMany({
        where,
        include: {
          _count: { select: { items: true } },
        },
        orderBy: { [params.sortBy]: params.sortOrder },
        skip,
        take: params.pageSize,
      }),
      db.payrollRun.count({ where }),
    ]);

    return NextResponse.json({
      data: runs,
      pagination: {
        page: params.page,
        pageSize: params.pageSize,
        total,
        totalPages: Math.ceil(total / params.pageSize),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Invalid query parameters", details: error },
        { status: 400 }
      );
    }
    console.error("[GET /api/payroll]", error);
    return NextResponse.json(
      { error: "Internal server error" },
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
    const data = runPayrollSchema.parse(body);

    // Check for duplicate period
    const existing = await db.payrollRun.findUnique({
      where: { period: data.period },
    });

    if (existing) {
      return NextResponse.json(
        { error: `A payroll run already exists for period ${data.period}` },
        { status: 409 }
      );
    }

    const payrollRun = await db.payrollRun.create({
      data: {
        period: data.period,
        startDate: data.startDate,
        endDate: data.endDate,
        payDate: data.payDate,
        status: "DRAFT",
        notes: data.notes ?? null,
      },
    });

    await logAudit({
      userId: session.user.id,
      action: "CREATE",
      entity: "PayrollRun",
      entityId: payrollRun.id,
      newValues: { period: data.period, status: "DRAFT" },
    });

    return NextResponse.json({ data: payrollRun }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[POST /api/payroll]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

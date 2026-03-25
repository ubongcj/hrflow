export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

const reviewCycleEnum = z.enum(["QUARTERLY", "SEMI_ANNUAL", "ANNUAL"]);
const reviewStatusEnum = z.enum(["DRAFT", "IN_PROGRESS", "SUBMITTED", "APPROVED"]);

const createReviewSchema = z.object({
  employeeId: z.string().min(1, "Employee ID is required"),
  reviewerId: z.string().min(1, "Reviewer ID is required"),
  cycle: reviewCycleEnum.default("ANNUAL"),
  period: z.string().min(1, "Period is required"),
  goals: z.array(z.object({
    title: z.string(),
    weight: z.number().optional(),
    rating: z.number().optional(),
  })).optional().nullable(),
  competencies: z.array(z.object({
    name: z.string(),
    rating: z.number().optional(),
    comments: z.string().optional(),
  })).optional().nullable(),
});

const reviewFilterSchema = z.object({
  employeeId: z.string().optional(),
  reviewerId: z.string().optional(),
  status: reviewStatusEnum.optional(),
  cycle: reviewCycleEnum.optional(),
  period: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;

    const params = reviewFilterSchema.parse({
      employeeId: searchParams.get("employeeId") ?? undefined,
      reviewerId: searchParams.get("reviewerId") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      cycle: searchParams.get("cycle") ?? undefined,
      period: searchParams.get("period") ?? undefined,
      page: searchParams.get("page") ?? 1,
      pageSize: searchParams.get("pageSize") ?? 20,
    });

    const where: Prisma.PerformanceReviewWhereInput = {};

    // Employees can only see their own reviews
    if (session.user.role === "EMPLOYEE") {
      const employee = await db.employee.findUnique({
        where: { userId: session.user.id },
      });
      if (!employee) {
        return NextResponse.json({ data: [], pagination: { page: 1, pageSize: params.pageSize, total: 0, totalPages: 0 } });
      }
      where.employeeId = employee.id;
    } else {
      if (params.employeeId) where.employeeId = params.employeeId;
      if (params.reviewerId) where.reviewerId = params.reviewerId;
    }

    if (params.status) where.status = params.status;
    if (params.cycle) where.cycle = params.cycle;
    if (params.period) where.period = params.period;

    const skip = (params.page - 1) * params.pageSize;

    const [reviews, total] = await Promise.all([
      db.performanceReview.findMany({
        where,
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeId: true,
              department: { select: { id: true, name: true } },
              position: { select: { id: true, title: true } },
            },
          },
          reviewer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: params.pageSize,
      }),
      db.performanceReview.count({ where }),
    ]);

    return NextResponse.json({
      data: reviews,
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
    console.error("[GET /api/performance]", error);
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
    const data = createReviewSchema.parse(body);

    // Verify employee exists
    const employee = await db.employee.findUnique({
      where: { id: data.employeeId },
    });
    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    // Verify reviewer exists
    const reviewer = await db.employee.findUnique({
      where: { id: data.reviewerId },
    });
    if (!reviewer) {
      return NextResponse.json({ error: "Reviewer not found" }, { status: 404 });
    }

    const review = await db.performanceReview.create({
      data: {
        employeeId: data.employeeId,
        reviewerId: data.reviewerId,
        cycle: data.cycle,
        period: data.period,
        status: "DRAFT",
        goals: data.goals ?? undefined,
        competencies: data.competencies ?? undefined,
      },
      include: {
        employee: {
          select: { id: true, firstName: true, lastName: true, employeeId: true },
        },
        reviewer: {
          select: { id: true, firstName: true, lastName: true, employeeId: true },
        },
      },
    });

    // Notify the employee
    await db.notification.create({
      data: {
        userId: employee.userId,
        type: "PERFORMANCE_REVIEW",
        title: "Performance Review Created",
        message: `A ${data.cycle.toLowerCase().replace("_", " ")} performance review has been created for period ${data.period}.`,
        link: `/performance/reviews/${review.id}`,
      },
    });

    await logAudit({
      userId: session.user.id,
      action: "CREATE",
      entity: "PerformanceReview",
      entityId: review.id,
      newValues: {
        employeeId: data.employeeId,
        reviewerId: data.reviewerId,
        cycle: data.cycle,
        period: data.period,
      },
    });

    return NextResponse.json({ data: review }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[POST /api/performance]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

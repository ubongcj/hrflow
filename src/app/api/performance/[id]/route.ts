export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { z } from "zod";
import type { ReviewStatus } from "@prisma/client";

type RouteContext = { params: Promise<{ id: string }> };

const updateReviewSchema = z.object({
  overallRating: z.coerce.number().min(1).max(5).optional().nullable(),
  strengths: z.string().max(5000).optional().nullable(),
  improvements: z.string().max(5000).optional().nullable(),
  comments: z.string().max(5000).optional().nullable(),
  employeeComments: z.string().max(5000).optional().nullable(),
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
  status: z.enum(["DRAFT", "IN_PROGRESS", "SUBMITTED", "APPROVED"]).optional(),
});

const VALID_STATUS_TRANSITIONS: Record<ReviewStatus, ReviewStatus[]> = {
  DRAFT: ["IN_PROGRESS"],
  IN_PROGRESS: ["SUBMITTED", "DRAFT"],
  SUBMITTED: ["APPROVED", "IN_PROGRESS"],
  APPROVED: [],
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    const review = await db.performanceReview.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeId: true,
            workEmail: true,
            department: { select: { id: true, name: true } },
            position: { select: { id: true, title: true } },
            userId: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeId: true,
            workEmail: true,
          },
        },
      },
    });

    if (!review) {
      return NextResponse.json(
        { error: "Performance review not found" },
        { status: 404 }
      );
    }

    // Employees can only see their own reviews
    if (session.user.role === "EMPLOYEE") {
      if (review.employee.userId !== session.user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    return NextResponse.json({ data: review });
  } catch (error) {
    console.error("[GET /api/performance/[id]]", error);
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
    const data = updateReviewSchema.parse(body);

    const existing = await db.performanceReview.findUnique({
      where: { id },
      include: {
        employee: { select: { userId: true, firstName: true, lastName: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Performance review not found" },
        { status: 404 }
      );
    }

    if (existing.status === "APPROVED") {
      return NextResponse.json(
        { error: "Cannot modify an approved review" },
        { status: 400 }
      );
    }

    // Validate status transition
    if (data.status && data.status !== existing.status) {
      const allowed = VALID_STATUS_TRANSITIONS[existing.status];
      if (!allowed.includes(data.status)) {
        return NextResponse.json(
          {
            error: `Invalid status transition from ${existing.status} to ${data.status}. Allowed: ${allowed.join(", ") || "none"}`,
          },
          { status: 400 }
        );
      }
    }

    const updateData: Record<string, unknown> = {};
    if (data.overallRating !== undefined) updateData.overallRating = data.overallRating;
    if (data.strengths !== undefined) updateData.strengths = data.strengths;
    if (data.improvements !== undefined) updateData.improvements = data.improvements;
    if (data.comments !== undefined) updateData.comments = data.comments;
    if (data.employeeComments !== undefined) updateData.employeeComments = data.employeeComments;
    if (data.goals !== undefined) updateData.goals = data.goals;
    if (data.competencies !== undefined) updateData.competencies = data.competencies;

    if (data.status !== undefined) {
      updateData.status = data.status;
      if (data.status === "SUBMITTED") {
        updateData.submittedAt = new Date();
      }
      if (data.status === "APPROVED") {
        updateData.approvedAt = new Date();
      }
    }

    const review = await db.performanceReview.update({
      where: { id },
      data: updateData,
      include: {
        employee: {
          select: { id: true, firstName: true, lastName: true, employeeId: true },
        },
        reviewer: {
          select: { id: true, firstName: true, lastName: true, employeeId: true },
        },
      },
    });

    // Notify employee on status changes
    if (data.status && data.status !== existing.status && existing.employee.userId) {
      const messages: Record<string, string> = {
        IN_PROGRESS: "Your performance review is now in progress.",
        SUBMITTED: "Your performance review has been submitted for approval.",
        APPROVED: "Your performance review has been approved.",
      };

      if (messages[data.status]) {
        await db.notification.create({
          data: {
            userId: existing.employee.userId,
            type: "PERFORMANCE_REVIEW",
            title: "Performance Review Update",
            message: messages[data.status],
            link: `/performance/reviews/${id}`,
          },
        });
      }
    }

    await logAudit({
      userId: session.user.id,
      action: "UPDATE",
      entity: "PerformanceReview",
      entityId: id,
      oldValues: { status: existing.status, overallRating: existing.overallRating },
      newValues: { status: review.status, overallRating: review.overallRating },
    });

    return NextResponse.json({ data: review });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[PUT /api/performance/[id]]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

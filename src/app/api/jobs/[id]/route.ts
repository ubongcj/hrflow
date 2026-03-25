export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { updateJobSchema } from "@/lib/validations/recruitment";
import slugify from "slugify";
import type { JobStatus } from "@prisma/client";

type RouteContext = { params: Promise<{ id: string }> };

// Valid status transitions
const VALID_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  DRAFT: ["PENDING_APPROVAL", "CANCELLED"],
  PENDING_APPROVAL: ["APPROVED", "DRAFT", "CANCELLED"],
  APPROVED: ["PUBLISHED", "CANCELLED"],
  PUBLISHED: ["CLOSED", "CANCELLED"],
  CLOSED: [],
  CANCELLED: ["DRAFT"],
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const session = await auth();

    const job = await db.job.findUnique({
      where: { id },
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { applications: true } },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    // Non-authenticated users can only see published jobs
    if (!session?.user && job.status !== "PUBLISHED") {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    return NextResponse.json({ data: job });
  } catch (error) {
    console.error("[GET /api/jobs/[id]]", error);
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
    const data = updateJobSchema.parse(body);

    const existingJob = await db.job.findUnique({ where: { id } });
    if (!existingJob) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    // Validate status transition if status is being changed
    if (data.status && data.status !== existingJob.status) {
      const allowed = VALID_TRANSITIONS[existingJob.status];
      if (!allowed.includes(data.status)) {
        return NextResponse.json(
          {
            error: `Invalid status transition from ${existingJob.status} to ${data.status}. Allowed: ${allowed.join(", ") || "none"}`,
          },
          { status: 400 }
        );
      }
    }

    // Regenerate slug if title changed
    let slug = existingJob.slug;
    if (data.title && data.title !== existingJob.title) {
      slug = slugify(data.title, { lower: true, strict: true });
      const conflict = await db.job.findFirst({
        where: { slug, id: { not: id } },
      });
      if (conflict) {
        slug = `${slug}-${Date.now().toString(36)}`;
      }
    }

    const updateData: Record<string, unknown> = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.title !== undefined) updateData.slug = slug;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.departmentId !== undefined) updateData.departmentId = data.departmentId;
    if (data.requirements !== undefined) updateData.requirements = data.requirements;
    if (data.benefits !== undefined) updateData.benefits = data.benefits;
    if (data.location !== undefined) updateData.location = data.location;
    if (data.workMode !== undefined) updateData.workMode = data.workMode;
    if (data.experienceLevel !== undefined) updateData.experienceLevel = data.experienceLevel;
    if (data.salaryMin !== undefined) updateData.salaryMin = data.salaryMin;
    if (data.salaryMax !== undefined) updateData.salaryMax = data.salaryMax;
    if (data.currency !== undefined) updateData.currency = data.currency;
    if (data.showSalary !== undefined) updateData.showSalary = data.showSalary;
    if (data.positions !== undefined) updateData.positions = data.positions;
    if (data.closingDate !== undefined) updateData.closingDate = data.closingDate;

    if (data.status !== undefined) {
      updateData.status = data.status;
      if (data.status === "PUBLISHED") {
        updateData.publishedAt = new Date();
      }
      if (data.status === "APPROVED") {
        updateData.approvedBy = session.user.id;
        updateData.approvedAt = new Date();
      }
    }

    const job = await db.job.update({
      where: { id },
      data: updateData,
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { applications: true } },
      },
    });

    await logAudit({
      userId: session.user.id,
      action: "UPDATE",
      entity: "Job",
      entityId: job.id,
      oldValues: { status: existingJob.status, title: existingJob.title },
      newValues: { status: job.status, title: job.title },
    });

    return NextResponse.json({ data: job });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[PUT /api/jobs/[id]]", error);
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

    const existingJob = await db.job.findUnique({ where: { id } });
    if (!existingJob) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existingJob.status === "PUBLISHED") {
      return NextResponse.json(
        { error: "Cannot delete a published job. Close it first." },
        { status: 400 }
      );
    }

    await db.job.delete({ where: { id } });

    await logAudit({
      userId: session.user.id,
      action: "DELETE",
      entity: "Job",
      entityId: id,
      oldValues: { title: existingJob.title, status: existingJob.status },
    });

    return NextResponse.json({ message: "Job deleted successfully" });
  } catch (error) {
    console.error("[DELETE /api/jobs/[id]]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

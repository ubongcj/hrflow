export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { updateApplicationStageSchema } from "@/lib/validations/recruitment";
import type { ApplicationStage } from "@prisma/client";

type RouteContext = { params: Promise<{ id: string }> };

// Valid stage transitions through the recruitment pipeline
const VALID_STAGE_TRANSITIONS: Record<ApplicationStage, ApplicationStage[]> = {
  NEW: ["SCREENED", "REJECTED", "WITHDRAWN"],
  SCREENED: ["INTERVIEW", "REJECTED", "WITHDRAWN"],
  INTERVIEW: ["OFFER", "REJECTED", "WITHDRAWN"],
  OFFER: ["HIRED", "REJECTED", "WITHDRAWN"],
  HIRED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

// Notification messages for each stage change
const STAGE_NOTIFICATIONS: Partial<Record<ApplicationStage, { title: string; message: (jobTitle: string) => string }>> = {
  SCREENED: {
    title: "Application Under Review",
    message: (jobTitle) => `Your application for "${jobTitle}" is being reviewed.`,
  },
  INTERVIEW: {
    title: "Interview Stage",
    message: (jobTitle) => `Congratulations! You've been moved to the interview stage for "${jobTitle}".`,
  },
  OFFER: {
    title: "Offer Stage",
    message: (jobTitle) => `Great news! You've reached the offer stage for "${jobTitle}".`,
  },
  HIRED: {
    title: "You're Hired!",
    message: (jobTitle) => `Congratulations! You've been hired for the "${jobTitle}" position.`,
  },
  REJECTED: {
    title: "Application Update",
    message: (jobTitle) => `Thank you for your interest in "${jobTitle}". Unfortunately, we have decided to proceed with other candidates.`,
  },
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    const application = await db.application.findUnique({
      where: { id },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            resumeUrl: true,
            linkedinUrl: true,
            portfolioUrl: true,
            source: true,
            userId: true,
          },
        },
        job: {
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            department: { select: { id: true, name: true } },
          },
        },
        interviews: {
          orderBy: { scheduledAt: "desc" },
        },
        documents: {
          orderBy: { createdAt: "desc" },
        },
        offerLetter: true,
      },
    });

    if (!application) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    // Candidates can only view their own applications
    if (session.user.role === "CANDIDATE") {
      const candidate = await db.candidate.findUnique({
        where: { userId: session.user.id },
      });
      if (!candidate || candidate.id !== application.candidateId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    return NextResponse.json({ data: application });
  } catch (error) {
    console.error("[GET /api/applications/[id]]", error);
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

    const data = updateApplicationStageSchema.parse({
      ...body,
      applicationId: id,
    });

    const existing = await db.application.findUnique({
      where: { id },
      include: {
        job: { select: { title: true } },
        candidate: { select: { userId: true, firstName: true, lastName: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    // Validate stage transition
    if (data.stage !== existing.stage) {
      const allowed = VALID_STAGE_TRANSITIONS[existing.stage];
      if (!allowed.includes(data.stage)) {
        return NextResponse.json(
          {
            error: `Invalid stage transition from ${existing.stage} to ${data.stage}. Allowed: ${allowed.join(", ") || "none"}`,
          },
          { status: 400 }
        );
      }
    }

    const updateData: Record<string, unknown> = {
      stage: data.stage,
    };

    if (data.notes !== undefined) {
      updateData.notes = data.notes;
    }

    if (data.stage === "REJECTED" && data.rejectionReason) {
      updateData.rejectionReason = data.rejectionReason;
    }

    const application = await db.application.update({
      where: { id },
      data: updateData,
      include: {
        candidate: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        job: {
          select: { id: true, title: true, slug: true },
        },
      },
    });

    // Send notification to candidate on stage change
    if (data.stage !== existing.stage) {
      const notification = STAGE_NOTIFICATIONS[data.stage];
      if (notification && existing.candidate.userId) {
        await db.notification.create({
          data: {
            userId: existing.candidate.userId,
            type: "JOB_APPLICATION",
            title: notification.title,
            message: notification.message(existing.job.title),
            link: `/candidate-portal/applications/${id}`,
          },
        });
      }
    }

    await logAudit({
      userId: session.user.id,
      action: "UPDATE",
      entity: "Application",
      entityId: id,
      oldValues: { stage: existing.stage },
      newValues: { stage: data.stage, notes: data.notes },
    });

    return NextResponse.json({ data: application });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[PUT /api/applications/[id]]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

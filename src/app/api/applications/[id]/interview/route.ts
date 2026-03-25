export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { scheduleInterviewSchema } from "@/lib/validations/recruitment";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();

    const data = scheduleInterviewSchema.parse({
      ...body,
      applicationId: id,
    });

    // Verify application exists
    const application = await db.application.findUnique({
      where: { id },
      include: {
        candidate: { select: { userId: true, firstName: true, lastName: true } },
        job: { select: { title: true } },
      },
    });

    if (!application) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    // Application must be at INTERVIEW stage or moving to it
    if (application.stage !== "INTERVIEW" && application.stage !== "SCREENED") {
      return NextResponse.json(
        { error: `Cannot schedule interview for application at stage: ${application.stage}` },
        { status: 400 }
      );
    }

    // If at SCREENED, auto-advance to INTERVIEW
    if (application.stage === "SCREENED") {
      await db.application.update({
        where: { id },
        data: { stage: "INTERVIEW" },
      });
    }

    const interview = await db.interview.create({
      data: {
        applicationId: id,
        scheduledAt: data.scheduledAt,
        duration: data.duration,
        location: data.location ?? null,
        meetingLink: data.meetingLink ?? null,
        interviewers: data.interviewers as unknown as Prisma.InputJsonValue,
        type: data.type,
        status: "SCHEDULED",
      },
    });

    // Notify the candidate
    if (application.candidate.userId) {
      await db.notification.create({
        data: {
          userId: application.candidate.userId,
          type: "INTERVIEW_SCHEDULED",
          title: "Interview Scheduled",
          message: `An interview has been scheduled for your application to "${application.job.title}" on ${data.scheduledAt.toLocaleDateString()}.`,
          link: `/candidate-portal/applications/${id}`,
        },
      });
    }

    // Notify interviewers
    const interviewerUserIds = data.interviewers
      .map((i) => i.userId)
      .filter(Boolean);

    if (interviewerUserIds.length > 0) {
      await db.notification.createMany({
        data: interviewerUserIds.map((userId) => ({
          userId,
          type: "INTERVIEW_SCHEDULED" as const,
          title: "Interview Assignment",
          message: `You've been assigned as an interviewer for ${application.candidate.firstName} ${application.candidate.lastName} - "${application.job.title}".`,
          link: `/recruitment/applications/${id}`,
        })),
      });
    }

    await logAudit({
      userId: session.user.id,
      action: "CREATE",
      entity: "Interview",
      entityId: interview.id,
      newValues: {
        applicationId: id,
        scheduledAt: data.scheduledAt.toISOString(),
        type: data.type,
        interviewerCount: data.interviewers.length,
      },
    });

    return NextResponse.json({ data: interview }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[POST /api/applications/[id]/interview]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

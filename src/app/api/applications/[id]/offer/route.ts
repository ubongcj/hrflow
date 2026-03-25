export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { createOfferLetterSchema } from "@/lib/validations/recruitment";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();

    const data = createOfferLetterSchema.parse({
      ...body,
      applicationId: id,
    });

    // Verify application exists and is at OFFER stage
    const application = await db.application.findUnique({
      where: { id },
      include: {
        candidate: { select: { userId: true, firstName: true, lastName: true } },
        job: { select: { title: true } },
        offerLetter: true,
      },
    });

    if (!application) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    if (application.stage !== "OFFER" && application.stage !== "INTERVIEW") {
      return NextResponse.json(
        {
          error: `Cannot generate offer for application at stage: ${application.stage}. Must be at INTERVIEW or OFFER stage.`,
        },
        { status: 400 }
      );
    }

    // Check if an offer letter already exists
    if (application.offerLetter) {
      return NextResponse.json(
        { error: "An offer letter already exists for this application" },
        { status: 409 }
      );
    }

    // If at INTERVIEW, auto-advance to OFFER
    if (application.stage === "INTERVIEW") {
      await db.application.update({
        where: { id },
        data: { stage: "OFFER" },
      });
    }

    const offerLetter = await db.offerLetter.create({
      data: {
        applicationId: id,
        salary: data.salary,
        startDate: data.startDate,
        position: data.position,
        department: data.department,
        benefits: data.benefits ?? undefined,
        terms: data.terms ?? null,
        expiresAt: data.expiresAt ?? null,
      },
    });

    // Notify the candidate
    if (application.candidate.userId) {
      await db.notification.create({
        data: {
          userId: application.candidate.userId,
          type: "OFFER_LETTER",
          title: "Offer Letter Ready",
          message: `An offer letter for the "${application.job.title}" position is ready for your review.`,
          link: `/candidate-portal/applications/${id}`,
        },
      });
    }

    await logAudit({
      userId: session.user.id,
      action: "CREATE",
      entity: "OfferLetter",
      entityId: offerLetter.id,
      newValues: {
        applicationId: id,
        salary: data.salary,
        position: data.position,
        department: data.department,
        startDate: data.startDate.toISOString(),
      },
    });

    return NextResponse.json({ data: offerLetter }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[POST /api/applications/[id]/offer]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

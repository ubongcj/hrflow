export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import {
  createApplicationSchema,
  applicationFilterSchema,
} from "@/lib/validations/recruitment";
import type { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;

    const params = applicationFilterSchema.parse({
      jobId: searchParams.get("jobId") ?? undefined,
      candidateId: searchParams.get("candidateId") ?? undefined,
      stage: searchParams.get("stage") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      page: searchParams.get("page") ?? 1,
      pageSize: searchParams.get("pageSize") ?? 20,
      sortBy: searchParams.get("sortBy") ?? "appliedAt",
      sortOrder: searchParams.get("sortOrder") ?? "desc",
    });

    const where: Prisma.ApplicationWhereInput = {};

    if (params.jobId) {
      where.jobId = params.jobId;
    }

    if (params.candidateId) {
      where.candidateId = params.candidateId;
    }

    if (params.stage) {
      where.stage = params.stage;
    }

    if (params.search) {
      where.OR = [
        {
          candidate: {
            OR: [
              { firstName: { contains: params.search, mode: "insensitive" } },
              { lastName: { contains: params.search, mode: "insensitive" } },
              { email: { contains: params.search, mode: "insensitive" } },
            ],
          },
        },
        {
          job: {
            title: { contains: params.search, mode: "insensitive" },
          },
        },
      ];
    }

    // If user is a CANDIDATE, only show their own applications
    if (session.user.role === "CANDIDATE") {
      const candidate = await db.candidate.findUnique({
        where: { userId: session.user.id },
      });
      if (!candidate) {
        return NextResponse.json({ data: [], pagination: { page: 1, pageSize: params.pageSize, total: 0, totalPages: 0 } });
      }
      where.candidateId = candidate.id;
    }

    const skip = (params.page - 1) * params.pageSize;

    const [applications, total] = await Promise.all([
      db.application.findMany({
        where,
        include: {
          candidate: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              resumeUrl: true,
            },
          },
          job: {
            select: {
              id: true,
              title: true,
              slug: true,
              department: { select: { id: true, name: true } },
            },
          },
          _count: { select: { interviews: true } },
        },
        orderBy: { [params.sortBy]: params.sortOrder },
        skip,
        take: params.pageSize,
      }),
      db.application.count({ where }),
    ]);

    return NextResponse.json({
      data: applications,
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
    console.error("[GET /api/applications]", error);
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
    const data = createApplicationSchema.parse(body);

    // Verify job exists and is published
    const job = await db.job.findUnique({ where: { id: data.jobId } });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (job.status !== "PUBLISHED") {
      return NextResponse.json(
        { error: "This job is not accepting applications" },
        { status: 400 }
      );
    }

    // Get or verify candidate record
    let candidate = await db.candidate.findUnique({
      where: { userId: session.user.id },
    });

    if (!candidate) {
      // Auto-create candidate profile from user
      const user = await db.user.findUnique({ where: { id: session.user.id } });
      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      candidate = await db.candidate.create({
        data: {
          userId: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
        },
      });
    }

    // Check for duplicate application
    const existingApplication = await db.application.findUnique({
      where: {
        jobId_candidateId: {
          jobId: data.jobId,
          candidateId: candidate.id,
        },
      },
    });

    if (existingApplication) {
      return NextResponse.json(
        { error: "You have already applied for this position" },
        { status: 409 }
      );
    }

    const application = await db.application.create({
      data: {
        jobId: data.jobId,
        candidateId: candidate.id,
        coverLetter: data.coverLetter ?? null,
        resumeUrl: data.resumeUrl ?? candidate.resumeUrl ?? null,
        stage: "NEW",
      },
      include: {
        candidate: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        job: {
          select: { id: true, title: true, slug: true },
        },
      },
    });

    // Notify HR about new application
    const hrUsers = await db.user.findMany({
      where: { role: { in: ["HR_ADMIN", "SUPER_ADMIN"] }, isActive: true },
      select: { id: true },
    });

    if (hrUsers.length > 0) {
      await db.notification.createMany({
        data: hrUsers.map((u) => ({
          userId: u.id,
          type: "JOB_APPLICATION" as const,
          title: "New Job Application",
          message: `${candidate!.firstName} ${candidate!.lastName} applied for ${job.title}`,
          link: `/recruitment/applications/${application.id}`,
        })),
      });
    }

    await logAudit({
      userId: session.user.id,
      action: "CREATE",
      entity: "Application",
      entityId: application.id,
      newValues: { jobId: data.jobId, candidateId: candidate.id },
    });

    return NextResponse.json({ data: application }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[POST /api/applications]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

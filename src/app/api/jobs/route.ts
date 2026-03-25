export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { createJobSchema, jobFilterSchema } from "@/lib/validations/recruitment";
import slugify from "slugify";
import type { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const session = await auth();

    const params = jobFilterSchema.parse({
      search: searchParams.get("search") ?? undefined,
      departmentId: searchParams.get("departmentId") ?? undefined,
      workMode: searchParams.get("workMode") ?? undefined,
      experienceLevel: searchParams.get("experienceLevel") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      page: searchParams.get("page") ?? 1,
      pageSize: searchParams.get("pageSize") ?? 20,
      sortBy: searchParams.get("sortBy") ?? "createdAt",
      sortOrder: searchParams.get("sortOrder") ?? "desc",
    });

    const where: Prisma.JobWhereInput = {};

    // Public (unauthenticated) users can only see PUBLISHED jobs
    if (!session?.user) {
      where.status = "PUBLISHED";
    } else if (params.status) {
      where.status = params.status;
    }

    if (params.departmentId) {
      where.departmentId = params.departmentId;
    }

    if (params.workMode) {
      where.workMode = params.workMode;
    }

    if (params.experienceLevel) {
      where.experienceLevel = params.experienceLevel;
    }

    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: "insensitive" } },
        { description: { contains: params.search, mode: "insensitive" } },
        { location: { contains: params.search, mode: "insensitive" } },
      ];
    }

    const skip = (params.page - 1) * params.pageSize;

    const [jobs, total] = await Promise.all([
      db.job.findMany({
        where,
        include: {
          department: { select: { id: true, name: true, code: true } },
          _count: { select: { applications: true } },
        },
        orderBy: { [params.sortBy]: params.sortOrder },
        skip,
        take: params.pageSize,
      }),
      db.job.count({ where }),
    ]);

    return NextResponse.json({
      data: jobs,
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
    console.error("[GET /api/jobs]", error);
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
    const data = createJobSchema.parse(body);

    // Generate unique slug from title
    let slug = slugify(data.title, { lower: true, strict: true });
    const existingSlug = await db.job.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    const job = await db.job.create({
      data: {
        title: data.title,
        slug,
        description: data.description,
        departmentId: data.departmentId,
        requirements: data.requirements ?? undefined,
        benefits: data.benefits ?? undefined,
        location: data.location ?? null,
        workMode: data.workMode,
        experienceLevel: data.experienceLevel,
        salaryMin: data.salaryMin ?? null,
        salaryMax: data.salaryMax ?? null,
        currency: data.currency,
        showSalary: data.showSalary,
        positions: data.positions,
        closingDate: data.closingDate ?? null,
        status: "DRAFT",
        createdBy: session.user.id,
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await logAudit({
      userId: session.user.id,
      action: "CREATE",
      entity: "Job",
      entityId: job.id,
      newValues: { title: job.title, slug: job.slug, status: job.status },
    });

    return NextResponse.json({ data: job }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[POST /api/jobs]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

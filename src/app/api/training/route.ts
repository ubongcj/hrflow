export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

const createTrainingSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().max(5000).optional().nullable(),
  provider: z.string().max(200).optional().nullable(),
  duration: z.coerce.number().int().min(1).optional().nullable(),
  url: z.string().url("Invalid URL").optional().nullable(),
  isRequired: z.boolean().default(false),
});

const trainingFilterSchema = z.object({
  search: z.string().optional(),
  isRequired: z.enum(["true", "false"]).optional(),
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

    const params = trainingFilterSchema.parse({
      search: searchParams.get("search") ?? undefined,
      isRequired: searchParams.get("isRequired") ?? undefined,
      page: searchParams.get("page") ?? 1,
      pageSize: searchParams.get("pageSize") ?? 20,
    });

    const where: Prisma.TrainingWhereInput = {};

    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: "insensitive" } },
        { description: { contains: params.search, mode: "insensitive" } },
        { provider: { contains: params.search, mode: "insensitive" } },
      ];
    }

    if (params.isRequired !== undefined) {
      where.isRequired = params.isRequired === "true";
    }

    const skip = (params.page - 1) * params.pageSize;

    const [trainings, total] = await Promise.all([
      db.training.findMany({
        where,
        include: {
          _count: { select: { assignments: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: params.pageSize,
      }),
      db.training.count({ where }),
    ]);

    return NextResponse.json({
      data: trainings,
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
    console.error("[GET /api/training]", error);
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
    const data = createTrainingSchema.parse(body);

    const training = await db.training.create({
      data: {
        title: data.title,
        description: data.description ?? null,
        provider: data.provider ?? null,
        duration: data.duration ?? null,
        url: data.url ?? null,
        isRequired: data.isRequired,
      },
    });

    await logAudit({
      userId: session.user.id,
      action: "CREATE",
      entity: "Training",
      entityId: training.id,
      newValues: { title: data.title, isRequired: data.isRequired },
    });

    return NextResponse.json({ data: training }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[POST /api/training]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

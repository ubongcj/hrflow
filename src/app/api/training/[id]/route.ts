export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { z } from "zod";

type RouteContext = { params: Promise<{ id: string }> };

const updateTrainingSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional().nullable(),
  provider: z.string().max(200).optional().nullable(),
  duration: z.coerce.number().int().min(1).optional().nullable(),
  url: z.string().url("Invalid URL").optional().nullable(),
  isRequired: z.boolean().optional(),
});

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    const training = await db.training.findUnique({
      where: { id },
      include: {
        assignments: {
          include: {
            employee: {
              select: {
                id: true,
                employeeId: true,
                firstName: true,
                lastName: true,
                department: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { assignedAt: "desc" },
        },
      },
    });

    if (!training) {
      return NextResponse.json(
        { error: "Training not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: training });
  } catch (error) {
    console.error("[GET /api/training/[id]]", error);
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
    const data = updateTrainingSchema.parse(body);

    const existing = await db.training.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Training not found" },
        { status: 404 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.provider !== undefined) updateData.provider = data.provider;
    if (data.duration !== undefined) updateData.duration = data.duration;
    if (data.url !== undefined) updateData.url = data.url;
    if (data.isRequired !== undefined) updateData.isRequired = data.isRequired;

    const training = await db.training.update({
      where: { id },
      data: updateData,
    });

    await logAudit({
      userId: session.user.id,
      action: "UPDATE",
      entity: "Training",
      entityId: id,
      oldValues: { title: existing.title },
      newValues: { title: training.title },
    });

    return NextResponse.json({ data: training });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[PUT /api/training/[id]]", error);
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

    const existing = await db.training.findUnique({
      where: { id },
      include: { _count: { select: { assignments: true } } },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Training not found" },
        { status: 404 }
      );
    }

    await db.training.delete({ where: { id } });

    await logAudit({
      userId: session.user.id,
      action: "DELETE",
      entity: "Training",
      entityId: id,
      oldValues: { title: existing.title, assignmentCount: existing._count.assignments },
    });

    return NextResponse.json({ message: "Training deleted successfully" });
  } catch (error) {
    console.error("[DELETE /api/training/[id]]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

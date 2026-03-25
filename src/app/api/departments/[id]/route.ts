export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { hasPermission } from "@/lib/rbac";

type RouteContext = { params: Promise<{ id: string }> };

const updateDepartmentSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  code: z
    .string()
    .min(1)
    .max(20)
    .regex(/^[A-Z0-9_-]+$/, "Code must be uppercase alphanumeric with dashes or underscores")
    .optional(),
  description: z.string().max(500).optional().nullable(),
  managerId: z.string().optional().nullable(),
  parentId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    const department = await db.department.findUnique({
      where: { id },
      include: {
        manager: {
          select: { id: true, firstName: true, lastName: true, employeeId: true },
        },
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true, code: true } },
        employees: {
          where: { employmentStatus: "ACTIVE" },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeId: true,
            positionId: true,
            position: { select: { title: true } },
          },
        },
        _count: { select: { employees: true } },
      },
    });

    if (!department) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    return NextResponse.json({
      data: {
        ...department,
        employeeCount: department._count.employees,
        _count: undefined,
      },
    });
  } catch (error) {
    console.error("GET /api/departments/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch department" },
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

    if (!hasPermission(session.user.role, "manage_settings")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateDepartmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await db.department.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    const data = parsed.data;

    // If code is being changed, check for duplicates
    if (data.code && data.code !== existing.code) {
      const duplicate = await db.department.findUnique({
        where: {
          companyId_code: { companyId: existing.companyId, code: data.code },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: "A department with this code already exists" },
          { status: 409 }
        );
      }
    }

    const updated = await db.department.update({
      where: { id },
      data: {
        name: data.name,
        code: data.code,
        description: data.description,
        managerId: data.managerId,
        parentId: data.parentId,
        isActive: data.isActive,
      },
      include: {
        manager: {
          select: { id: true, firstName: true, lastName: true },
        },
        _count: { select: { employees: true } },
      },
    });

    await logAudit(
      session.user.id,
      "UPDATE",
      "Department",
      id,
      { name: existing.name, code: existing.code },
      { name: updated.name, code: updated.code },
    );

    return NextResponse.json({
      data: {
        ...updated,
        employeeCount: updated._count.employees,
        _count: undefined,
      },
    });
  } catch (error) {
    console.error("PUT /api/departments/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update department" },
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

    if (!hasPermission(session.user.role, "manage_settings")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;

    const existing = await db.department.findUnique({
      where: { id },
      include: { _count: { select: { employees: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    if (existing._count.employees > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot delete department with active employees. Reassign employees first.",
        },
        { status: 400 }
      );
    }

    // Soft delete
    await db.department.update({
      where: { id },
      data: { isActive: false },
    });

    await logAudit(
      session.user.id,
      "DELETE",
      "Department",
      id,
      { name: existing.name, code: existing.code },
    );

    return NextResponse.json({ message: "Department deleted successfully" });
  } catch (error) {
    console.error("DELETE /api/departments/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete department" },
      { status: 500 }
    );
  }
}

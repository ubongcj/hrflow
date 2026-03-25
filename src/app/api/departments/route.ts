export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { hasPermission } from "@/lib/rbac";

const createDepartmentSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  code: z
    .string()
    .min(1, "Code is required")
    .max(20)
    .regex(/^[A-Z0-9_-]+$/, "Code must be uppercase alphanumeric with dashes or underscores"),
  description: z.string().max(500).optional().nullable(),
  companyId: z.string().min(1, "Company ID is required"),
  managerId: z.string().optional().nullable(),
  parentId: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const departments = await db.department.findMany({
      where: { isActive: true },
      include: {
        manager: {
          select: { id: true, firstName: true, lastName: true, employeeId: true },
        },
        parent: { select: { id: true, name: true } },
        _count: {
          select: { employees: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const data = departments.map((dept) => ({
      ...dept,
      employeeCount: dept._count.employees,
      _count: undefined,
    }));

    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET /api/departments error:", error);
    return NextResponse.json(
      { error: "Failed to fetch departments" },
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

    if (!hasPermission(session.user.role, "manage_settings")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createDepartmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Check for duplicate code within the company
    const existing = await db.department.findUnique({
      where: {
        companyId_code: { companyId: data.companyId, code: data.code },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "A department with this code already exists" },
        { status: 409 }
      );
    }

    const department = await db.department.create({
      data: {
        companyId: data.companyId,
        name: data.name,
        code: data.code,
        description: data.description,
        managerId: data.managerId,
        parentId: data.parentId,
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
      "CREATE",
      "Department",
      department.id,
      null,
      { name: data.name, code: data.code },
    );

    return NextResponse.json(
      {
        data: {
          ...department,
          employeeCount: department._count.employees,
          _count: undefined,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/departments error:", error);
    return NextResponse.json(
      { error: "Failed to create department" },
      { status: 500 }
    );
  }
}

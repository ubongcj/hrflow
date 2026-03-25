export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { hasPermission } from "@/lib/rbac";
import type { DocumentType } from "@prisma/client";

const documentFilterSchema = z.object({
  employeeId: z.string().min(1, "Employee ID is required"),
  type: z
    .enum([
      "CONTRACT",
      "ID_CARD",
      "CERTIFICATE",
      "RESUME",
      "OFFER_LETTER",
      "PAYSLIP",
      "TAX_DOCUMENT",
      "OTHER",
    ] as const satisfies readonly DocumentType[])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const createDocumentSchema = z.object({
  employeeId: z.string().min(1, "Employee ID is required"),
  name: z.string().min(1, "Document name is required").max(200),
  type: z.enum([
    "CONTRACT",
    "ID_CARD",
    "CERTIFICATE",
    "RESUME",
    "OFFER_LETTER",
    "PAYSLIP",
    "TAX_DOCUMENT",
    "OTHER",
  ] as const satisfies readonly DocumentType[]),
  url: z.string().min(1, "Document URL is required").max(1000),
  fileSize: z.coerce.number().int().min(0).optional().nullable(),
  mimeType: z.string().max(100).optional().nullable(),
  expiryDate: z.coerce.date().optional().nullable(),
  parentId: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = documentFilterSchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { employeeId, type, page, pageSize } = parsed.data;

    // Employees can only view their own documents
    if (!hasPermission(session.user.role, "view_employees")) {
      const ownEmployee = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!ownEmployee || ownEmployee.id !== employeeId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const where: Record<string, unknown> = { employeeId };
    if (type) where.type = type;

    const [data, total] = await Promise.all([
      db.document.findMany({
        where,
        include: {
          versions: {
            select: { id: true, version: true, createdAt: true },
            orderBy: { version: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.document.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    console.error("GET /api/documents error:", error);
    return NextResponse.json(
      { error: "Failed to fetch documents" },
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

    // HR/Admin or the employee themselves can upload documents
    const body = await request.json();
    const parsed = createDocumentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Verify access
    if (!hasPermission(session.user.role, "manage_employees")) {
      const ownEmployee = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!ownEmployee || ownEmployee.id !== data.employeeId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    // Verify employee exists
    const employee = await db.employee.findUnique({
      where: { id: data.employeeId },
      select: { id: true },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    // Determine version number
    let version = 1;
    if (data.parentId) {
      const parent = await db.document.findUnique({
        where: { id: data.parentId },
        select: { version: true },
      });
      if (parent) {
        version = parent.version + 1;
      }
    }

    const document = await db.document.create({
      data: {
        employeeId: data.employeeId,
        name: data.name,
        type: data.type,
        url: data.url,
        fileSize: data.fileSize,
        mimeType: data.mimeType,
        expiryDate: data.expiryDate,
        parentId: data.parentId,
        uploadedBy: session.user.id,
        version,
      },
    });

    await logAudit(
      session.user.id,
      "CREATE",
      "Document",
      document.id,
      null,
      { name: data.name, type: data.type, employeeId: data.employeeId },
    );

    return NextResponse.json({ data: document }, { status: 201 });
  } catch (error) {
    console.error("POST /api/documents error:", error);
    return NextResponse.json(
      { error: "Failed to create document" },
      { status: 500 }
    );
  }
}

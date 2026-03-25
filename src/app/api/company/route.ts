export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";

const updateCompanySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  logo: z.string().max(500).optional().nullable(),
  website: z.string().url().max(500).optional().nullable(),
  email: z.string().email().max(200).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(100).optional().nullable(),
  country: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional().nullable(),
  taxId: z.string().max(50).optional().nullable(),
  registrationNo: z.string().max(50).optional().nullable(),
  brandPrimary: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex color")
    .optional(),
  brandSecondary: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex color")
    .optional(),
  currency: z.string().max(10).optional(),
  timezone: z.string().max(50).optional(),
  fiscalYearStart: z.coerce.number().int().min(1).max(12).optional(),
});

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const company = await db.company.findFirst({
      include: {
        leavePolicies: {
          where: { isActive: true },
          orderBy: { leaveType: "asc" },
        },
        payrollSettings: true,
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company settings not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: company });
  } catch (error) {
    console.error("GET /api/company error:", error);
    return NextResponse.json(
      { error: "Failed to fetch company settings" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only SUPER_ADMIN and HR_ADMIN can update company settings
    if (!["SUPER_ADMIN", "HR_ADMIN"].includes(session.user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = updateCompanySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const company = await db.company.findFirst();
    if (!company) {
      return NextResponse.json(
        { error: "Company settings not found" },
        { status: 404 }
      );
    }

    const updated = await db.company.update({
      where: { id: company.id },
      data: {
        name: data.name,
        logo: data.logo,
        website: data.website,
        email: data.email,
        phone: data.phone,
        address: data.address,
        city: data.city,
        state: data.state,
        country: data.country,
        postalCode: data.postalCode,
        taxId: data.taxId,
        registrationNo: data.registrationNo,
        brandPrimary: data.brandPrimary,
        brandSecondary: data.brandSecondary,
        currency: data.currency,
        timezone: data.timezone,
        fiscalYearStart: data.fiscalYearStart,
      },
    });

    await logAudit(
      session.user.id,
      "UPDATE",
      "Company",
      company.id,
      { name: company.name, currency: company.currency },
      { name: updated.name, currency: updated.currency },
    );

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PUT /api/company error:", error);
    return NextResponse.json(
      { error: "Failed to update company settings" },
      { status: 500 }
    );
  }
}

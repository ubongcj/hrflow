export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { hasPermission } from "@/lib/rbac";
import { updateEmployeeSchema } from "@/lib/validations/employee";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Employees can only view their own profile
    if (!hasPermission(session.user.role, "view_employees")) {
      const ownEmployee = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!ownEmployee || ownEmployee.id !== id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const employee = await db.employee.findUnique({
      where: { id },
      include: {
        department: { select: { id: true, name: true, code: true } },
        position: { select: { id: true, title: true, gradeLevel: true } },
        manager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeId: true,
            workEmail: true,
          },
        },
        education: {
          orderBy: { startDate: "desc" },
        },
        workHistory: {
          orderBy: { startDate: "desc" },
        },
        documents: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            name: true,
            type: true,
            url: true,
            fileSize: true,
            mimeType: true,
            createdAt: true,
          },
        },
      },
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    return NextResponse.json({ data: employee });
  } catch (error) {
    console.error("GET /api/employees/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee" },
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

    if (!hasPermission(session.user.role, "manage_employees")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateEmployeeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await db.employee.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    const data = parsed.data;

    const updated = await db.employee.update({
      where: { id },
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        middleName: data.middleName,
        dateOfBirth: data.dateOfBirth,
        gender: data.gender,
        maritalStatus: data.maritalStatus,
        nationality: data.nationality,
        stateOfOrigin: data.stateOfOrigin,
        address: data.address,
        city: data.city,
        state: data.state,
        country: data.country,
        postalCode: data.postalCode,
        personalEmail: data.personalEmail,
        workEmail: data.workEmail?.toLowerCase(),
        phone: data.phone,
        alternatePhone: data.alternatePhone,
        emergencyName: data.emergencyName,
        emergencyPhone: data.emergencyPhone,
        emergencyRelation: data.emergencyRelation,
        emergencyAddress: data.emergencyAddress,
        departmentId: data.departmentId,
        positionId: data.positionId,
        managerId: data.managerId,
        employmentStatus: data.employmentStatus,
        employmentType: data.employmentType,
        hireDate: data.hireDate,
        confirmationDate: data.confirmationDate,
        terminationDate: data.terminationDate,
        terminationReason: data.terminationReason,
        probationEndDate: data.probationEndDate,
        bankName: data.bankName,
        bankAccountNo: data.bankAccountNo,
        bankSortCode: data.bankSortCode,
        taxId: data.taxId,
        pensionId: data.pensionId,
        nhfId: data.nhfId,
        nhisId: data.nhisId,
        ninNumber: data.ninNumber,
        basicSalary: data.basicSalary,
        housingAllowance: data.housingAllowance,
        transportAllowance: data.transportAllowance,
        medicalAllowance: data.medicalAllowance,
        otherAllowances: data.otherAllowances ?? undefined,
      },
      include: {
        department: { select: { id: true, name: true } },
        position: { select: { id: true, title: true } },
      },
    });

    // Sync firstName/lastName to User model
    if (data.firstName || data.lastName) {
      await db.user.update({
        where: { id: existing.userId },
        data: {
          ...(data.firstName && { firstName: data.firstName }),
          ...(data.lastName && { lastName: data.lastName }),
          ...(data.phone && { phone: data.phone }),
        },
      });
    }

    await logAudit(
      session.user.id,
      "UPDATE",
      "Employee",
      id,
      {
        firstName: existing.firstName,
        lastName: existing.lastName,
        departmentId: existing.departmentId,
        employmentStatus: existing.employmentStatus,
      },
      {
        firstName: updated.firstName,
        lastName: updated.lastName,
        departmentId: updated.departmentId,
        employmentStatus: updated.employmentStatus,
      },
    );

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PUT /api/employees/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update employee" },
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

    if (!hasPermission(session.user.role, "manage_employees")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;

    const existing = await db.employee.findUnique({
      where: { id },
      select: { id: true, userId: true, firstName: true, lastName: true, employeeId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    // Soft delete: set user isActive to false and employee status to TERMINATED
    await db.$transaction([
      db.user.update({
        where: { id: existing.userId },
        data: { isActive: false },
      }),
      db.employee.update({
        where: { id },
        data: {
          employmentStatus: "TERMINATED",
          terminationDate: new Date(),
        },
      }),
    ]);

    await logAudit(
      session.user.id,
      "DELETE",
      "Employee",
      id,
      { employeeId: existing.employeeId, firstName: existing.firstName, lastName: existing.lastName },
    );

    return NextResponse.json({ message: "Employee deactivated successfully" });
  } catch (error) {
    console.error("DELETE /api/employees/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to deactivate employee" },
      { status: 500 }
    );
  }
}

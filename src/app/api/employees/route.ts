export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/services/audit";
import { hasPermission } from "@/lib/rbac";
import {
  createEmployeeSchema,
  employeeFilterSchema,
} from "@/lib/validations/employee";
import bcrypt from "bcryptjs";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "view_employees") && !hasPermission(session.user.role, "view_own_data")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = employeeFilterSchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      search,
      departmentId,
      employmentStatus,
      employmentType,
      managerId,
      page,
      pageSize,
      sortBy,
      sortOrder,
    } = parsed.data;

    const where: Record<string, unknown> = {};

    // Employees can only view themselves
    if (!hasPermission(session.user.role, "view_employees")) {
      const employee = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!employee) {
        return NextResponse.json({ data: [], total: 0, page, pageSize });
      }
      where.id = employee.id;
    }

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { employeeId: { contains: search, mode: "insensitive" } },
        { workEmail: { contains: search, mode: "insensitive" } },
      ];
    }

    if (departmentId) where.departmentId = departmentId;
    if (employmentStatus) where.employmentStatus = employmentStatus;
    if (employmentType) where.employmentType = employmentType;
    if (managerId) where.managerId = managerId;

    const [data, total] = await Promise.all([
      db.employee.findMany({
        where,
        include: {
          department: { select: { id: true, name: true, code: true } },
          position: { select: { id: true, title: true } },
          manager: {
            select: { id: true, firstName: true, lastName: true, employeeId: true },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      db.employee.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    console.error("GET /api/employees error:", error);
    return NextResponse.json(
      { error: "Failed to fetch employees" },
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

    if (!hasPermission(session.user.role, "manage_employees")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createEmployeeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Check for existing user with same email
    const existingUser = await db.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 409 }
      );
    }

    // Generate employeeId like EMP-0001
    const lastEmployee = await db.employee.findFirst({
      orderBy: { employeeId: "desc" },
      select: { employeeId: true },
    });

    let nextNumber = 1;
    if (lastEmployee?.employeeId) {
      const match = lastEmployee.employeeId.match(/EMP-(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      }
    }
    const employeeId = `EMP-${String(nextNumber).padStart(4, "0")}`;

    // Hash password
    const password = data.password || "Welcome@123";
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user and employee in a transaction
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: data.email.toLowerCase(),
          password: hashedPassword,
          firstName: data.firstName,
          lastName: data.lastName,
          role: "EMPLOYEE",
          phone: data.phone,
          isActive: true,
        },
      });

      const employee = await tx.employee.create({
        data: {
          userId: user.id,
          employeeId,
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
          workEmail: data.workEmail.toLowerCase(),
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

      return employee;
    });

    await logAudit(
      session.user.id,
      "CREATE",
      "Employee",
      result.id,
      null,
      { employeeId, email: data.email, firstName: data.firstName, lastName: data.lastName },
    );

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    console.error("POST /api/employees error:", error);
    return NextResponse.json(
      { error: "Failed to create employee" },
      { status: 500 }
    );
  }
}

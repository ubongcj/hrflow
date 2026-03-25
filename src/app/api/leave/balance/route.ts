export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/rbac";

const querySchema = z.object({
  employeeId: z.string().optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = querySchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const currentYear = new Date().getFullYear();
    const year = parsed.data.year ?? currentYear;
    let employeeId = parsed.data.employeeId;

    // If no employeeId provided, default to current user's employee record
    if (!employeeId) {
      const employee = await db.employee.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!employee) {
        return NextResponse.json(
          { error: "Employee record not found" },
          { status: 404 }
        );
      }
      employeeId = employee.id;
    } else {
      // Verify access: only HR/Admin or the employee themselves can view balances
      if (!hasPermission(session.user.role, "manage_leave")) {
        const employee = await db.employee.findUnique({
          where: { userId: session.user.id },
          select: { id: true },
        });
        if (!employee || employee.id !== employeeId) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      }
    }

    const balances = await db.leaveBalance.findMany({
      where: {
        employeeId,
        year,
      },
      orderBy: { leaveType: "asc" },
    });

    // Compute available balance for each type
    const data = balances.map((b) => ({
      ...b,
      available: b.entitled + b.carriedOver - b.used - b.pending,
    }));

    return NextResponse.json({ data, year, employeeId });
  } catch (error) {
    console.error("GET /api/leave/balance error:", error);
    return NextResponse.json(
      { error: "Failed to fetch leave balances" },
      { status: 500 }
    );
  }
}

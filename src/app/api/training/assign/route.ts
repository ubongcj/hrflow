export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/services/audit";
import { z } from "zod";

const assignTrainingSchema = z.object({
  trainingId: z.string().min(1, "Training ID is required"),
  employeeIds: z.array(z.string().min(1)).min(1, "At least one employee is required"),
  dueDate: z.coerce.date().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const data = assignTrainingSchema.parse(body);

    // Verify training exists
    const training = await db.training.findUnique({
      where: { id: data.trainingId },
    });

    if (!training) {
      return NextResponse.json(
        { error: "Training not found" },
        { status: 404 }
      );
    }

    // Verify all employees exist
    const employees = await db.employee.findMany({
      where: { id: { in: data.employeeIds } },
      select: { id: true, userId: true, firstName: true, lastName: true },
    });

    if (employees.length !== data.employeeIds.length) {
      const foundIds = new Set(employees.map((e) => e.id));
      const missing = data.employeeIds.filter((id) => !foundIds.has(id));
      return NextResponse.json(
        { error: `Employees not found: ${missing.join(", ")}` },
        { status: 404 }
      );
    }

    // Check for existing assignments to avoid duplicates
    const existingAssignments = await db.trainingAssignment.findMany({
      where: {
        trainingId: data.trainingId,
        employeeId: { in: data.employeeIds },
      },
      select: { employeeId: true },
    });

    const alreadyAssigned = new Set(existingAssignments.map((a) => a.employeeId));
    const newEmployeeIds = data.employeeIds.filter((id) => !alreadyAssigned.has(id));

    if (newEmployeeIds.length === 0) {
      return NextResponse.json(
        { error: "All specified employees are already assigned to this training" },
        { status: 409 }
      );
    }

    // Create assignments
    await db.trainingAssignment.createMany({
      data: newEmployeeIds.map((employeeId) => ({
        trainingId: data.trainingId,
        employeeId,
        status: "NOT_STARTED" as const,
        dueDate: data.dueDate ?? null,
      })),
    });

    // Notify assigned employees
    const newEmployees = employees.filter((e) => newEmployeeIds.includes(e.id));
    const notifications = newEmployees.map((emp) => ({
      userId: emp.userId,
      type: "GENERAL" as const,
      title: "Training Assigned",
      message: `You have been assigned the training: "${training.title}".${data.dueDate ? ` Due by ${data.dueDate.toLocaleDateString()}.` : ""}`,
      link: `/training/${data.trainingId}`,
    }));

    if (notifications.length > 0) {
      await db.notification.createMany({ data: notifications });
    }

    await logAudit({
      userId: session.user.id,
      action: "CREATE",
      entity: "TrainingAssignment",
      entityId: data.trainingId,
      newValues: {
        trainingId: data.trainingId,
        trainingTitle: training.title,
        assignedCount: newEmployeeIds.length,
        skippedCount: alreadyAssigned.size,
      },
    });

    return NextResponse.json(
      {
        data: {
          assigned: newEmployeeIds.length,
          skipped: alreadyAssigned.size,
          trainingId: data.trainingId,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error },
        { status: 400 }
      );
    }
    console.error("[POST /api/training/assign]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

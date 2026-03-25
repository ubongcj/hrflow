"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { EmployeeForm } from "@/components/employees/employee-form";
import type { CreateEmployeeInput } from "@/lib/validations/employee";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function NewEmployeePage() {
  const router = useRouter();

  const createMutation = useMutation({
    mutationFn: async (data: CreateEmployeeInput) => {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to create employee");
      }
      return res.json();
    },
    onSuccess: (result) => {
      const id = result?.data?.id ?? result?.id;
      router.push(id ? `/employees/${id}` : "/employees");
    },
  });

  const handleSubmit = async (data: CreateEmployeeInput) => {
    await createMutation.mutateAsync(data);
  };

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/employees">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Add Employee</h1>
          <p className="text-muted-foreground">
            Create a new employee record in the system.
          </p>
        </div>
      </div>

      {createMutation.isError && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {createMutation.error.message}
        </div>
      )}

      <EmployeeForm onSubmit={handleSubmit} />
    </div>
  );
}

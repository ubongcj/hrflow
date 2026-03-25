"use client";

import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  EmployeeTable,
  type Employee,
  type Department,
} from "@/components/employees/employee-table";
import { useDebounce } from "@/lib/hooks/use-debounce";

interface EmployeesResponse {
  data: Employee[];
  total: number;
  page: number;
  pageSize: number;
}

export default function EmployeesPage() {
  const queryClient = useQueryClient();

  // Filter state
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const debouncedSearch = useDebounce(search, 400);

  // Build query params
  const buildParams = useCallback(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (departmentFilter && departmentFilter !== "all")
      params.set("departmentId", departmentFilter);
    if (statusFilter && statusFilter !== "all")
      params.set("employmentStatus", statusFilter);
    if (typeFilter && typeFilter !== "all")
      params.set("employmentType", typeFilter);
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    params.set("sortBy", "createdAt");
    params.set("sortOrder", "desc");
    return params.toString();
  }, [debouncedSearch, departmentFilter, statusFilter, typeFilter, page, pageSize]);

  // Fetch employees
  const {
    data: employeesRes,
    isLoading: employeesLoading,
  } = useQuery<EmployeesResponse>({
    queryKey: [
      "employees",
      debouncedSearch,
      departmentFilter,
      statusFilter,
      typeFilter,
      page,
      pageSize,
    ],
    queryFn: async () => {
      const res = await fetch(`/api/employees?${buildParams()}`);
      if (!res.ok) throw new Error("Failed to fetch employees");
      return res.json();
    },
  });

  // Fetch departments for filter dropdown
  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ["departments"],
    queryFn: async () => {
      const res = await fetch("/api/departments");
      if (!res.ok) throw new Error("Failed to fetch departments");
      const json = await res.json();
      return json.data ?? json;
    },
  });

  // Bulk status mutation
  const bulkMutation = useMutation({
    mutationFn: async ({
      ids,
      status,
    }: {
      ids: string[];
      status: string;
    }) => {
      const res = await fetch("/api/employees/bulk-status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeIds: ids, employmentStatus: status }),
      });
      if (!res.ok) throw new Error("Bulk update failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
  });

  // CSV export
  const handleExportCsv = useCallback(async () => {
    try {
      const res = await fetch(`/api/employees/export?${buildParams()}`);
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Fallback: client-side CSV from current data
      if (!employeesRes?.data?.length) return;
      const headers = [
        "Employee ID",
        "First Name",
        "Last Name",
        "Email",
        "Department",
        "Position",
        "Status",
        "Type",
        "Hire Date",
      ];
      const rows = employeesRes.data.map((e) => [
        e.employeeId,
        e.firstName,
        e.lastName,
        e.workEmail,
        e.department?.name ?? "",
        e.position?.title ?? "",
        e.employmentStatus,
        e.employmentType,
        e.hireDate,
      ]);
      const csvContent = [headers, ...rows]
        .map((r) => r.map((c) => `"${c}"`).join(","))
        .join("\n");
      const blob = new Blob([csvContent], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }, [buildParams, employeesRes]);

  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setPage(1);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const handleDepartmentFilterChange = useCallback((value: string) => {
    setDepartmentFilter(value);
    setPage(1);
  }, []);

  const handleStatusFilterChange = useCallback((value: string) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const handleTypeFilterChange = useCallback((value: string) => {
    setTypeFilter(value);
    setPage(1);
  }, []);

  const handleBulkStatusChange = useCallback(
    (ids: string[], status: string) => {
      bulkMutation.mutate({ ids, status });
    },
    [bulkMutation]
  );

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Employees</h1>
        <p className="text-muted-foreground">
          Manage your organisation&apos;s workforce.
        </p>
      </div>

      <EmployeeTable
        employees={employeesRes?.data ?? []}
        departments={departments}
        totalCount={employeesRes?.total ?? 0}
        page={page}
        pageSize={pageSize}
        isLoading={employeesLoading}
        search={search}
        departmentFilter={departmentFilter}
        statusFilter={statusFilter}
        typeFilter={typeFilter}
        onSearchChange={handleSearchChange}
        onDepartmentFilterChange={handleDepartmentFilterChange}
        onStatusFilterChange={handleStatusFilterChange}
        onTypeFilterChange={handleTypeFilterChange}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        onBulkStatusChange={handleBulkStatusChange}
        onExportCsv={handleExportCsv}
      />
    </div>
  );
}

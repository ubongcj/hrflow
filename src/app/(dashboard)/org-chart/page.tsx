"use client";

import { useState, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  Search,
  ChevronDown,
  ChevronRight,
  Building2,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Department, Employee } from "@prisma/client";

interface OrgNode {
  id: string;
  name: string;
  code: string;
  managerId: string | null;
  parentId: string | null;
  manager: {
    id: string;
    firstName: string;
    lastName: string;
    employeeId: string;
    user: { avatar: string | null };
    position: { title: string } | null;
  } | null;
  employees: {
    id: string;
    firstName: string;
    lastName: string;
    employeeId: string;
    user: { avatar: string | null };
    position: { title: string } | null;
  }[];
  children: OrgNode[];
}

async function fetchOrgChart(): Promise<OrgNode[]> {
  const res = await fetch("/api/org-chart");
  if (!res.ok) throw new Error("Failed to fetch org chart");
  return res.json();
}

function getInitials(firstName: string, lastName: string) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

interface PersonNodeProps {
  name: string;
  position: string | null;
  avatar: string | null;
  employeeId: string;
  isManager?: boolean;
  highlight?: boolean;
}

function PersonNode({
  name,
  position,
  avatar,
  employeeId,
  isManager,
  highlight,
}: PersonNodeProps) {
  const [first, ...rest] = name.split(" ");
  const last = rest.join(" ");
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-card p-3 transition-all",
        isManager && "border-primary/30 bg-primary/5",
        highlight && "ring-2 ring-primary shadow-lg"
      )}
    >
      <Avatar className="h-9 w-9">
        {avatar && <AvatarImage src={avatar} alt={name} />}
        <AvatarFallback className="text-xs">
          {getInitials(first, last || first)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{name}</p>
        <p className="text-xs text-muted-foreground truncate">
          {position ?? employeeId}
        </p>
      </div>
      {isManager && (
        <Badge variant="outline" className="text-[10px] ml-auto shrink-0">
          Manager
        </Badge>
      )}
    </div>
  );
}

interface DepartmentNodeProps {
  node: OrgNode;
  level: number;
  searchTerm: string;
  expandedNodes: Set<string>;
  toggleExpand: (id: string) => void;
}

function DepartmentNode({
  node,
  level,
  searchTerm,
  expandedNodes,
  toggleExpand,
}: DepartmentNodeProps) {
  const isExpanded = expandedNodes.has(node.id);
  const hasChildren = node.children.length > 0 || node.employees.length > 0;
  const term = searchTerm.toLowerCase();

  const matchesSearch = useCallback(
    (emp: { firstName: string; lastName: string }) =>
      term === "" ||
      `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(term),
    [term]
  );

  const nodeMatches =
    term === "" ||
    node.name.toLowerCase().includes(term) ||
    (node.manager && matchesSearch(node.manager)) ||
    node.employees.some(matchesSearch);

  const childMatches = useMemo(() => {
    function checkChildren(n: OrgNode): boolean {
      if (
        n.name.toLowerCase().includes(term) ||
        (n.manager && matchesSearch(n.manager)) ||
        n.employees.some(matchesSearch)
      ) {
        return true;
      }
      return n.children.some(checkChildren);
    }
    return term === "" || node.children.some(checkChildren);
  }, [node, term, matchesSearch]);

  if (term !== "" && !nodeMatches && !childMatches) return null;

  const nonManagerEmployees = node.employees.filter(
    (e) => e.id !== node.managerId
  );

  return (
    <div className={cn("relative", level > 0 && "ml-8")}>
      {/* Connector line */}
      {level > 0 && (
        <div className="absolute -left-4 top-0 h-6 w-4 border-l-2 border-b-2 border-border rounded-bl-lg" />
      )}

      {/* Department header */}
      <button
        type="button"
        onClick={() => toggleExpand(node.id)}
        className="flex items-center gap-2 w-full rounded-lg border bg-card px-4 py-3 text-left transition-all hover:bg-muted/50 hover:shadow-sm"
      >
        {hasChildren ? (
          isExpanded ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          )
        ) : (
          <div className="h-4 w-4 shrink-0" />
        )}
        <Building2 className="h-4 w-4 text-primary shrink-0" />
        <span className="font-semibold text-sm">{node.name}</span>
        <span className="text-xs text-muted-foreground ml-1">({node.code})</span>
        <div className="ml-auto flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            <Users className="mr-1 h-3 w-3" />
            {node.employees.length}
          </Badge>
        </div>
      </button>

      {/* Expanded content */}
      {isExpanded && (
        <div className="mt-2 ml-6 space-y-2">
          {/* Manager */}
          {node.manager && (
            <PersonNode
              name={`${node.manager.firstName} ${node.manager.lastName}`}
              position={node.manager.position?.title ?? null}
              avatar={node.manager.user?.avatar ?? null}
              employeeId={node.manager.employeeId}
              isManager
              highlight={
                term !== "" && matchesSearch(node.manager)
              }
            />
          )}

          {/* Employees (non-manager) */}
          {nonManagerEmployees.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {nonManagerEmployees.map((emp) => (
                <PersonNode
                  key={emp.id}
                  name={`${emp.firstName} ${emp.lastName}`}
                  position={emp.position?.title ?? null}
                  avatar={emp.user?.avatar ?? null}
                  employeeId={emp.employeeId}
                  highlight={term !== "" && matchesSearch(emp)}
                />
              ))}
            </div>
          )}

          {/* Child departments */}
          {node.children.length > 0 && (
            <div className="space-y-2 mt-3">
              {node.children.map((child) => (
                <DepartmentNode
                  key={child.id}
                  node={child}
                  level={level + 1}
                  searchTerm={searchTerm}
                  expandedNodes={expandedNodes}
                  toggleExpand={toggleExpand}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function OrgChartPage() {
  const [search, setSearch] = useState("");
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  const { data: orgData = [], isLoading } = useQuery({
    queryKey: ["org-chart"],
    queryFn: fetchOrgChart,
    select: (data) => {
      // Build tree: only show root departments (parentId === null)
      const buildTree = (nodes: OrgNode[]): OrgNode[] => {
        const nodeMap = new Map<string, OrgNode>();
        nodes.forEach((n) => nodeMap.set(n.id, { ...n, children: [] }));

        const roots: OrgNode[] = [];
        nodeMap.forEach((node) => {
          if (node.parentId && nodeMap.has(node.parentId)) {
            nodeMap.get(node.parentId)!.children.push(node);
          } else {
            roots.push(node);
          }
        });
        return roots;
      };

      return buildTree(data);
    },
  });

  // Auto-expand all when searching
  const effectiveExpanded = useMemo(() => {
    if (search.trim()) {
      const allIds = new Set<string>();
      function collectIds(nodes: OrgNode[]) {
        nodes.forEach((n) => {
          allIds.add(n.id);
          collectIds(n.children);
        });
      }
      collectIds(orgData);
      return allIds;
    }
    return expandedNodes;
  }, [search, orgData, expandedNodes]);

  function toggleExpand(id: string) {
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function expandAll() {
    const allIds = new Set<string>();
    function collectIds(nodes: OrgNode[]) {
      nodes.forEach((n) => {
        allIds.add(n.id);
        collectIds(n.children);
      });
    }
    collectIds(orgData);
    setExpandedNodes(allIds);
  }

  function collapseAll() {
    setExpandedNodes(new Set());
  }

  // Count total employees
  const totalEmployees = useMemo(() => {
    let count = 0;
    function countEmp(nodes: OrgNode[]) {
      nodes.forEach((n) => {
        count += n.employees.length;
        countEmp(n.children);
      });
    }
    countEmp(orgData);
    return count;
  }, [orgData]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-80" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Organization Chart</h1>
        <p className="text-muted-foreground mt-1">
          View your company&apos;s organizational structure and hierarchy
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search people or departments..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="text-sm text-primary hover:underline"
          >
            Expand All
          </button>
          <span className="text-muted-foreground">|</span>
          <button
            type="button"
            onClick={collapseAll}
            className="text-sm text-primary hover:underline"
          >
            Collapse All
          </button>
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm text-muted-foreground">
          <span>{orgData.length} departments</span>
          <span>{totalEmployees} employees</span>
        </div>
      </div>

      {/* Org Tree */}
      {orgData.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Building2 className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <p className="text-lg font-medium text-muted-foreground">
              No departments found
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Set up your company departments to see the org chart.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {orgData.map((node) => (
            <DepartmentNode
              key={node.id}
              node={node}
              level={0}
              searchTerm={search}
              expandedNodes={effectiveExpanded}
              toggleExpand={toggleExpand}
            />
          ))}
        </div>
      )}
    </div>
  );
}

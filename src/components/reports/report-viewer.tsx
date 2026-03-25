"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Download,
  FileSpreadsheet,
  BarChart3,
  TableIcon,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface ReportViewerProps {
  reportType: string;
  title: string;
  filters?: {
    startDate?: string;
    endDate?: string;
    department?: string;
  };
  onClose?: () => void;
}

interface ReportData {
  columns: { key: string; label: string; type?: string }[];
  rows: Record<string, string | number | boolean | null>[];
  summary?: Record<string, string | number>;
  chartData?: {
    type: "bar" | "pie" | "line" | "area";
    data: Record<string, string | number>[];
    xKey: string;
    yKeys: string[];
    colors?: string[];
  };
}

async function fetchReport(
  type: string,
  filters: ReportViewerProps["filters"]
): Promise<ReportData> {
  const params = new URLSearchParams({ type });
  if (filters?.startDate) params.set("startDate", filters.startDate);
  if (filters?.endDate) params.set("endDate", filters.endDate);
  if (filters?.department) params.set("department", filters.department);
  const res = await fetch(`/api/reports?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch report data");
  return res.json();
}

function exportCSV(columns: ReportData["columns"], rows: ReportData["rows"], filename: string) {
  const header = columns.map((c) => `"${c.label}"`).join(",");
  const csvRows = rows.map((row) =>
    columns
      .map((col) => {
        const val = row[col.key];
        if (val === null || val === undefined) return '""';
        if (typeof val === "string") return `"${val.replace(/"/g, '""')}"`;
        return `"${val}"`;
      })
      .join(",")
  );
  const csv = [header, ...csvRows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportPDF(title: string) {
  // Trigger print dialog for the report section
  const printArea = document.getElementById("report-print-area");
  if (!printArea) return;
  const printWindow = window.open("", "_blank");
  if (!printWindow) return;
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${title} Report</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 20px; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f5f5f5; font-weight: 600; }
        h1 { font-size: 18px; margin-bottom: 4px; }
        .meta { color: #666; margin-bottom: 16px; }
      </style>
    </head>
    <body>
      <h1>${title} Report</h1>
      <p class="meta">Generated on ${new Date().toLocaleDateString()}</p>
      ${printArea.innerHTML}
    </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.print();
}

// Simple SVG-based bar chart
function SimpleBarChart({
  data,
  xKey,
  yKeys,
  colors = ["#2563eb", "#16a34a", "#ea580c", "#9333ea"],
}: {
  data: Record<string, string | number>[];
  xKey: string;
  yKeys: string[];
  colors?: string[];
}) {
  if (data.length === 0) return null;

  const maxVal = Math.max(
    ...data.flatMap((d) => yKeys.map((k) => Number(d[k]) || 0))
  );
  const chartHeight = 250;
  const chartWidth = Math.max(600, data.length * 80);
  const barWidth = Math.min(40, (chartWidth / data.length - 10) / yKeys.length);
  const padding = { top: 20, right: 40, bottom: 60, left: 60 };
  const plotW = chartWidth - padding.left - padding.right;
  const plotH = chartHeight - padding.top - padding.bottom;

  // Y-axis ticks
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((pct) => Math.round(maxVal * pct));

  return (
    <div className="overflow-x-auto">
      <svg
        width={chartWidth}
        height={chartHeight}
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="mx-auto"
      >
        {/* Y-axis grid lines and labels */}
        {yTicks.map((tick, i) => {
          const y = padding.top + plotH - (tick / (maxVal || 1)) * plotH;
          return (
            <g key={i}>
              <line
                x1={padding.left}
                y1={y}
                x2={chartWidth - padding.right}
                y2={y}
                stroke="#e5e7eb"
                strokeDasharray="4"
              />
              <text
                x={padding.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-muted-foreground"
                fontSize={10}
              >
                {tick.toLocaleString()}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {data.map((d, i) => {
          const groupX =
            padding.left + (i / data.length) * plotW + plotW / data.length / 2;
          return (
            <g key={i}>
              {yKeys.map((yKey, j) => {
                const val = Number(d[yKey]) || 0;
                const barH = (val / (maxVal || 1)) * plotH;
                const x =
                  groupX -
                  (yKeys.length * barWidth) / 2 +
                  j * barWidth;
                const y = padding.top + plotH - barH;
                return (
                  <g key={j}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth - 2}
                      height={barH}
                      fill={colors[j % colors.length]}
                      rx={2}
                      className="transition-all hover:opacity-80"
                    />
                    {barH > 15 && (
                      <text
                        x={x + (barWidth - 2) / 2}
                        y={y + 12}
                        textAnchor="middle"
                        fontSize={9}
                        fill="white"
                        fontWeight={600}
                      >
                        {val.toLocaleString()}
                      </text>
                    )}
                  </g>
                );
              })}
              {/* X label */}
              <text
                x={groupX}
                y={chartHeight - padding.bottom + 16}
                textAnchor="middle"
                className="fill-muted-foreground"
                fontSize={10}
                transform={`rotate(-30, ${groupX}, ${chartHeight - padding.bottom + 16})`}
              >
                {String(d[xKey]).slice(0, 12)}
              </text>
            </g>
          );
        })}

        {/* Legend */}
        {yKeys.length > 1 &&
          yKeys.map((key, i) => (
            <g key={key}>
              <rect
                x={padding.left + i * 100}
                y={chartHeight - 12}
                width={10}
                height={10}
                fill={colors[i % colors.length]}
                rx={2}
              />
              <text
                x={padding.left + i * 100 + 14}
                y={chartHeight - 3}
                fontSize={10}
                className="fill-muted-foreground"
              >
                {key}
              </text>
            </g>
          ))}
      </svg>
    </div>
  );
}

// Simple SVG-based pie chart
function SimplePieChart({
  data,
  xKey,
  yKeys,
  colors = ["#2563eb", "#16a34a", "#ea580c", "#9333ea", "#0891b2", "#db2777", "#65a30d", "#7c3aed"],
}: {
  data: Record<string, string | number>[];
  xKey: string;
  yKeys: string[];
  colors?: string[];
}) {
  if (data.length === 0 || yKeys.length === 0) return null;

  const yKey = yKeys[0];
  const total = data.reduce((sum, d) => sum + (Number(d[yKey]) || 0), 0);
  if (total === 0) return null;

  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 10;
  let startAngle = -Math.PI / 2;

  const slices = data.map((d, i) => {
    const value = Number(d[yKey]) || 0;
    const angle = (value / total) * 2 * Math.PI;
    const endAngle = startAngle + angle;
    const largeArc = angle > Math.PI ? 1 : 0;

    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);

    const pathData = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;

    const midAngle = startAngle + angle / 2;
    const labelR = r * 0.65;
    const labelX = cx + labelR * Math.cos(midAngle);
    const labelY = cy + labelR * Math.sin(midAngle);

    const slice = {
      path: pathData,
      color: colors[i % colors.length],
      label: String(d[xKey]),
      value,
      pct: ((value / total) * 100).toFixed(1),
      labelX,
      labelY,
      showLabel: angle > 0.3,
    };

    startAngle = endAngle;
    return slice;
  });

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {slices.map((s, i) => (
          <g key={i}>
            <path
              d={s.path}
              fill={s.color}
              stroke="white"
              strokeWidth={2}
              className="transition-all hover:opacity-80"
            />
            {s.showLabel && (
              <text
                x={s.labelX}
                y={s.labelY}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={10}
                fill="white"
                fontWeight={600}
              >
                {s.pct}%
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className="flex flex-col gap-1.5">
        {slices.map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <div
              className="h-3 w-3 rounded-sm shrink-0"
              style={{ backgroundColor: s.color }}
            />
            <span className="text-muted-foreground">{s.label}</span>
            <span className="font-medium ml-auto">{s.value.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const PAGE_SIZE = 15;

export function ReportViewer({ reportType, title, filters, onClose }: ReportViewerProps) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);

  const { data: report, isLoading } = useQuery({
    queryKey: ["report", reportType, filters],
    queryFn: () => fetchReport(reportType, filters),
  });

  const sortedRows = useMemo(() => {
    if (!report?.rows) return [];
    if (!sortKey) return report.rows;

    return [...report.rows].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDir === "asc" ? aVal - bVal : bVal - aVal;
      }
      const aStr = String(aVal);
      const bStr = String(bVal);
      return sortDir === "asc"
        ? aStr.localeCompare(bStr)
        : bStr.localeCompare(aStr);
    });
  }, [report?.rows, sortKey, sortDir]);

  const pagedRows = sortedRows.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE
  );
  const totalPages = Math.ceil(sortedRows.length / PAGE_SIZE);

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(0);
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No data available for this report.
      </div>
    );
  }

  return (
    <div className="space-y-4" id="report-print-area">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">
            {report.rows.length} records
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportCSV(
                report.columns,
                report.rows,
                `${reportType}-${new Date().toISOString().split("T")[0]}`
              )
            }
          >
            <FileSpreadsheet className="mr-2 h-3.5 w-3.5" />
            CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportPDF(title)}
          >
            <Download className="mr-2 h-3.5 w-3.5" />
            PDF
          </Button>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          )}
        </div>
      </div>

      {/* Summary */}
      {report.summary && Object.keys(report.summary).length > 0 && (
        <div className="flex flex-wrap gap-4">
          {Object.entries(report.summary).map(([key, value]) => (
            <div
              key={key}
              className="rounded-lg border bg-muted/30 px-4 py-2"
            >
              <p className="text-xs text-muted-foreground capitalize">
                {key.replace(/_/g, " ")}
              </p>
              <p className="text-lg font-bold">
                {typeof value === "number" ? value.toLocaleString() : value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Chart + Table Tabs */}
      <Tabs defaultValue="chart">
        <TabsList>
          <TabsTrigger value="chart">
            <BarChart3 className="mr-2 h-3.5 w-3.5" />
            Chart
          </TabsTrigger>
          <TabsTrigger value="table">
            <TableIcon className="mr-2 h-3.5 w-3.5" />
            Table
          </TabsTrigger>
        </TabsList>

        <TabsContent value="chart" className="mt-4">
          <div className="rounded-lg border bg-card p-6">
            {report.chartData ? (
              report.chartData.type === "pie" ? (
                <SimplePieChart
                  data={report.chartData.data}
                  xKey={report.chartData.xKey}
                  yKeys={report.chartData.yKeys}
                  colors={report.chartData.colors}
                />
              ) : (
                <SimpleBarChart
                  data={report.chartData.data}
                  xKey={report.chartData.xKey}
                  yKeys={report.chartData.yKeys}
                  colors={report.chartData.colors}
                />
              )
            ) : report.rows.length > 0 && report.columns.length >= 2 ? (
              <SimpleBarChart
                data={report.rows.slice(0, 20) as Record<string, string | number>[]}
                xKey={report.columns[0].key}
                yKeys={[report.columns[1].key]}
              />
            ) : (
              <p className="text-center text-muted-foreground py-12">
                No chart data available.
              </p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="table" className="mt-4">
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  {report.columns.map((col) => (
                    <TableHead
                      key={col.key}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => toggleSort(col.key)}
                    >
                      <div className="flex items-center gap-1">
                        {col.label}
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRows.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={report.columns.length}
                      className="text-center py-12 text-muted-foreground"
                    >
                      No records found.
                    </TableCell>
                  </TableRow>
                )}
                {pagedRows.map((row, i) => (
                  <TableRow key={i}>
                    {report.columns.map((col) => (
                      <TableCell key={col.key}>
                        {row[col.key] !== null && row[col.key] !== undefined
                          ? col.type === "currency"
                            ? Number(row[col.key]).toLocaleString("en-NG", {
                                style: "currency",
                                currency: "NGN",
                              })
                            : col.type === "percent"
                              ? `${row[col.key]}%`
                              : col.type === "date"
                                ? new Date(String(row[col.key])).toLocaleDateString()
                                : String(row[col.key])
                          : "-"}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  Page {page + 1} of {totalPages} ({sortedRows.length} rows)
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages - 1}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

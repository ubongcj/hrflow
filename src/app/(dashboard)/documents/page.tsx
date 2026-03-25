"use client";

import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  Upload,
  Search,
  Download,
  Trash2,
  Folder,
  FolderOpen,
  FileIcon,
  Clock,
  Loader2,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { Document, DocumentType, Employee } from "@prisma/client";

type DocumentWithEmployee = Document & {
  employee: Pick<Employee, "id" | "firstName" | "lastName" | "employeeId">;
  versions?: Document[];
};

const DOCUMENT_TYPES: { value: DocumentType; label: string; icon: string }[] = [
  { value: "CONTRACT", label: "Contracts", icon: "C" },
  { value: "ID_CARD", label: "ID Cards", icon: "I" },
  { value: "CERTIFICATE", label: "Certificates", icon: "E" },
  { value: "RESUME", label: "Resumes", icon: "R" },
  { value: "OFFER_LETTER", label: "Offer Letters", icon: "O" },
  { value: "PAYSLIP", label: "Payslips", icon: "P" },
  { value: "TAX_DOCUMENT", label: "Tax Documents", icon: "T" },
  { value: "OTHER", label: "Other", icon: "?" },
];

const PAGE_SIZE = 20;

async function fetchDocuments(params: {
  type?: string;
  search?: string;
  page?: number;
}): Promise<{ documents: DocumentWithEmployee[]; total: number }> {
  const sp = new URLSearchParams();
  if (params.type && params.type !== "ALL") sp.set("type", params.type);
  if (params.search) sp.set("search", params.search);
  sp.set("page", String(params.page ?? 1));
  sp.set("limit", String(PAGE_SIZE));
  const res = await fetch(`/api/documents?${sp.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch documents");
  return res.json();
}

async function uploadDocument(formData: FormData): Promise<Document> {
  const res = await fetch("/api/documents", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error("Failed to upload document");
  return res.json();
}

async function deleteDocument(id: string): Promise<void> {
  const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete document");
}

async function fetchVersionHistory(id: string): Promise<Document[]> {
  const res = await fetch(`/api/documents/${id}/versions`);
  if (!res.ok) throw new Error("Failed to fetch version history");
  return res.json();
}

function formatFileSize(bytes: number | null): string {
  if (!bytes) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileTypeColor(type: DocumentType): string {
  const colors: Record<DocumentType, string> = {
    CONTRACT: "text-blue-600 bg-blue-50 dark:bg-blue-950",
    ID_CARD: "text-purple-600 bg-purple-50 dark:bg-purple-950",
    CERTIFICATE: "text-amber-600 bg-amber-50 dark:bg-amber-950",
    RESUME: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950",
    OFFER_LETTER: "text-teal-600 bg-teal-50 dark:bg-teal-950",
    PAYSLIP: "text-green-600 bg-green-50 dark:bg-green-950",
    TAX_DOCUMENT: "text-red-600 bg-red-50 dark:bg-red-950",
    OTHER: "text-gray-600 bg-gray-50 dark:bg-gray-950",
  };
  return colors[type] ?? colors.OTHER;
}

export default function DocumentsPage() {
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<DocumentWithEmployee | null>(null);
  const [versions, setVersions] = useState<Document[]>([]);
  const [dragActive, setDragActive] = useState(false);

  // Upload form state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadType, setUploadType] = useState<DocumentType>("OTHER");
  const [uploadEmployeeId, setUploadEmployeeId] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["documents", typeFilter, search, page],
    queryFn: () => fetchDocuments({ type: typeFilter, search, page }),
  });

  const documents = data?.documents ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const uploadMutation = useMutation({
    mutationFn: uploadDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      setUploadOpen(false);
      setUploadFile(null);
      setUploadEmployeeId("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });

  function handleUpload() {
    if (!uploadFile) return;
    const formData = new FormData();
    formData.append("file", uploadFile);
    formData.append("type", uploadType);
    if (uploadEmployeeId) formData.append("employeeId", uploadEmployeeId);
    uploadMutation.mutate(formData);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      setUploadFile(files[0]);
      setUploadOpen(true);
    }
  }

  async function openVersionHistory(doc: DocumentWithEmployee) {
    setSelectedDoc(doc);
    try {
      const v = await fetchVersionHistory(doc.id);
      setVersions(v);
    } catch {
      setVersions([]);
    }
    setVersionOpen(true);
  }

  // Type folder counts
  const typeCounts = DOCUMENT_TYPES.map((dt) => ({
    ...dt,
    count: documents.filter((d) => d.type === dt.value).length,
  }));

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 grid-cols-4 lg:grid-cols-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Document Vault</h1>
          <p className="text-muted-foreground mt-1">
            Securely store and manage employee documents
          </p>
        </div>
        <Button onClick={() => setUploadOpen(true)}>
          <Upload className="mr-2 h-4 w-4" />
          Upload Document
        </Button>
      </div>

      {/* Drag and Drop Zone */}
      <div
        className={cn(
          "rounded-lg border-2 border-dashed p-8 text-center transition-colors",
          dragActive
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/50"
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
      >
        <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
        <p className="text-sm text-muted-foreground">
          Drag and drop files here, or{" "}
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="text-primary hover:underline font-medium"
          >
            browse files
          </button>
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          PDF, DOC, DOCX, JPG, PNG up to 10MB
        </p>
      </div>

      {/* Folder Navigation */}
      <div className="grid gap-3 grid-cols-4 lg:grid-cols-8">
        <button
          type="button"
          onClick={() => setTypeFilter("ALL")}
          className={cn(
            "flex flex-col items-center gap-1 rounded-lg border p-3 text-center transition-all hover:shadow-sm",
            typeFilter === "ALL" && "border-primary bg-primary/5"
          )}
        >
          <FolderOpen className="h-6 w-6 text-primary" />
          <span className="text-xs font-medium">All Files</span>
          <span className="text-[10px] text-muted-foreground">{total}</span>
        </button>
        {DOCUMENT_TYPES.map((dt) => (
          <button
            key={dt.value}
            type="button"
            onClick={() => setTypeFilter(dt.value)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-lg border p-3 text-center transition-all hover:shadow-sm",
              typeFilter === dt.value && "border-primary bg-primary/5"
            )}
          >
            <Folder
              className={cn(
                "h-6 w-6",
                typeFilter === dt.value ? "text-primary" : "text-muted-foreground"
              )}
            />
            <span className="text-xs font-medium truncate w-full">{dt.label}</span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search documents..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="pl-9"
        />
      </div>

      {/* Documents Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Documents</CardTitle>
              <CardDescription>{total} documents</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Version</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-12 text-muted-foreground"
                  >
                    No documents found. Upload your first document to get started.
                  </TableCell>
                </TableRow>
              )}
              {documents.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <FileIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="font-medium truncate max-w-[200px]">
                        {doc.name}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn("text-xs", getFileTypeColor(doc.type))}
                    >
                      {doc.type.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {doc.employee && (
                      <span className="text-sm">
                        {doc.employee.firstName} {doc.employee.lastName}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(doc.createdAt)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatFileSize(doc.fileSize)}
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => openVersionHistory(doc)}
                      className="text-sm text-primary hover:underline"
                    >
                      v{doc.version}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" asChild>
                        <a href={doc.url} target="_blank" rel="noopener noreferrer">
                          <Download className="h-4 w-4" />
                        </a>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMutation.mutate(doc.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-2 py-3 mt-2">
              <p className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
            <DialogDescription>
              Upload a new document to the vault.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="docFile">File</Label>
              {uploadFile ? (
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    <FileIcon className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{uploadFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(uploadFile.size)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setUploadFile(null)}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <label
                  htmlFor="docFile"
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-6 hover:border-primary/50 transition-colors"
                >
                  <Upload className="h-6 w-6 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Click to browse files
                  </span>
                  <input
                    id="docFile"
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setUploadFile(file);
                    }}
                  />
                </label>
              )}
            </div>

            <div className="space-y-2">
              <Label>Document Type</Label>
              <Select
                value={uploadType}
                onValueChange={(val) => setUploadType(val as DocumentType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_TYPES.map((dt) => (
                    <SelectItem key={dt.value} value={dt.value}>
                      {dt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="empId">Employee ID (optional)</Label>
              <Input
                id="empId"
                value={uploadEmployeeId}
                onChange={(e) => setUploadEmployeeId(e.target.value)}
                placeholder="Enter employee ID to associate"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={uploadMutation.isPending || !uploadFile}
            >
              {uploadMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Upload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Version History Dialog */}
      <Dialog open={versionOpen} onOpenChange={setVersionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Version History</DialogTitle>
            <DialogDescription>
              {selectedDoc?.name} - all versions
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            {/* Current version */}
            {selectedDoc && (
              <div className="flex items-center justify-between rounded-lg border p-3 bg-primary/5">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium">
                      Version {selectedDoc.version} (Current)
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(selectedDoc.updatedAt)} -{" "}
                      {formatFileSize(selectedDoc.fileSize)}
                    </p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" asChild>
                  <a href={selectedDoc.url} target="_blank" rel="noopener noreferrer">
                    <Download className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            )}

            {/* Previous versions */}
            {versions.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm">Version {v.version}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(v.updatedAt)} - {formatFileSize(v.fileSize)}
                    </p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" asChild>
                  <a href={v.url} target="_blank" rel="noopener noreferrer">
                    <Download className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            ))}

            {versions.length === 0 && (
              <p className="text-center text-sm text-muted-foreground py-4">
                No previous versions available.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

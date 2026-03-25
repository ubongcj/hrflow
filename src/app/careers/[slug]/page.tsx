"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  MapPin,
  Briefcase,
  Clock,
  Calendar,
  DollarSign,
  Users,
  CheckCircle2,
  Share2,
  ExternalLink,
  Building2,
  Globe,
  Copy,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, formatDate, formatCurrency } from "@/lib/utils";

interface JobDetail {
  id: string;
  title: string;
  slug: string;
  description: string;
  requirements: string[] | null;
  benefits: string[] | null;
  location: string | null;
  workMode: string;
  experienceLevel: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  showSalary: boolean;
  positions: number;
  closingDate: string | null;
  publishedAt: string | null;
  createdAt: string;
  department: { id: string; name: string };
}

interface CompanyInfo {
  name: string;
  logo: string | null;
  website: string | null;
  description: string | null;
  city: string | null;
  state: string | null;
  country: string;
}

interface JobDetailResponse {
  job: JobDetail;
  company: CompanyInfo | null;
}

const workModeLabels: Record<string, string> = {
  REMOTE: "Remote",
  HYBRID: "Hybrid",
  ON_SITE: "On-site",
};

const experienceLabels: Record<string, string> = {
  ENTRY: "Entry Level",
  MID: "Mid Level",
  SENIOR: "Senior Level",
  LEAD: "Lead / Principal",
  EXECUTIVE: "Executive",
};

async function fetchJobDetail(slug: string): Promise<JobDetailResponse> {
  const res = await fetch(`/api/careers/jobs/${slug}`);
  if (!res.ok) throw new Error("Failed to fetch job");
  return res.json();
}

function ShareButtons({ title, slug }: { title: string; slug: string }) {
  const url = typeof window !== "undefined" ? `${window.location.origin}/careers/${slug}` : "";

  function copyLink() {
    navigator.clipboard.writeText(url).catch(() => {});
  }

  function shareLinkedIn() {
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
      "_blank"
    );
  }

  function shareTwitter() {
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out this job: ${title}`)}&url=${encodeURIComponent(url)}`,
      "_blank"
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={copyLink} title="Copy link">
        <Copy className="h-4 w-4" />
        Copy Link
      </Button>
      <Button variant="outline" size="icon" className="h-8 w-8" onClick={shareLinkedIn} title="Share on LinkedIn">
        <span className="text-xs font-bold">in</span>
      </Button>
      <Button variant="outline" size="icon" className="h-8 w-8" onClick={shareTwitter} title="Share on X">
        <span className="text-xs font-bold">X</span>
      </Button>
    </div>
  );
}

export default function PublicJobDetailPage() {
  const params = useParams();
  const slug = params.slug as string;

  const { data, isLoading, error } = useQuery({
    queryKey: ["career-job", slug],
    queryFn: () => fetchJobDetail(slug),
    enabled: !!slug,
  });

  const job = data?.job;
  const company = data?.company;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
          <div className="h-8 w-32 bg-muted animate-pulse rounded" />
          <div className="h-12 w-96 bg-muted animate-pulse rounded" />
          <div className="h-64 bg-muted animate-pulse rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Briefcase className="h-14 w-14 mx-auto text-muted-foreground/30" />
          <h1 className="text-2xl font-bold">Job Not Found</h1>
          <p className="text-muted-foreground">
            This position may have been closed or removed.
          </p>
          <Button asChild>
            <Link href="/careers">
              <ArrowLeft className="h-4 w-4" />
              View All Positions
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const isExpired = job.closingDate && new Date(job.closingDate) < new Date();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-gradient-to-r from-primary/5 to-background">
        <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between">
            <Link
              href="/careers"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              All Positions
            </Link>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">HRFlow</span>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Title Section */}
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-primary mb-1">
                  {job.department.name}
                </p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                  {job.title}
                </h1>
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="gap-1.5 py-1 px-3">
                  {job.workMode === "REMOTE" ? (
                    <Globe className="h-3.5 w-3.5" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" />
                  )}
                  {workModeLabels[job.workMode]}
                </Badge>
                <Badge variant="outline" className="gap-1.5 py-1 px-3">
                  <Clock className="h-3.5 w-3.5" />
                  {experienceLabels[job.experienceLevel] ?? job.experienceLevel}
                </Badge>
                {job.location && (
                  <Badge variant="outline" className="gap-1.5 py-1 px-3">
                    <MapPin className="h-3.5 w-3.5" />
                    {job.location}
                  </Badge>
                )}
                {job.positions > 1 && (
                  <Badge variant="outline" className="gap-1.5 py-1 px-3">
                    <Users className="h-3.5 w-3.5" />
                    {job.positions} openings
                  </Badge>
                )}
              </div>

              {job.showSalary && (job.salaryMin || job.salaryMax) && (
                <div className="flex items-center gap-2 text-xl font-semibold text-primary">
                  <DollarSign className="h-5 w-5" />
                  {job.salaryMin && job.salaryMax
                    ? `${formatCurrency(job.salaryMin, job.currency)} - ${formatCurrency(job.salaryMax, job.currency)}`
                    : job.salaryMin
                    ? `From ${formatCurrency(job.salaryMin, job.currency)}`
                    : `Up to ${formatCurrency(job.salaryMax!, job.currency)}`}
                  <span className="text-sm font-normal text-muted-foreground">/ year</span>
                </div>
              )}

              {/* Apply Button (Mobile) */}
              <div className="lg:hidden">
                {isExpired ? (
                  <div className="rounded-lg bg-muted p-4 text-center">
                    <p className="font-medium text-muted-foreground">
                      This position is no longer accepting applications
                    </p>
                  </div>
                ) : (
                  <Button size="lg" className="w-full" asChild>
                    <Link href={`/careers/${job.slug}/apply`}>
                      Apply for this Position
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            {/* Description */}
            <div>
              <h2 className="text-xl font-semibold mb-4">About this Role</h2>
              <div className="text-muted-foreground whitespace-pre-wrap leading-relaxed">
                {job.description}
              </div>
            </div>

            {/* Requirements */}
            {job.requirements && (job.requirements as string[]).length > 0 && (
              <div>
                <h2 className="text-xl font-semibold mb-4">Requirements</h2>
                <ul className="space-y-3">
                  {(job.requirements as string[]).map((req, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                      <span className="text-muted-foreground">{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Benefits */}
            {job.benefits && (job.benefits as string[]).length > 0 && (
              <div>
                <h2 className="text-xl font-semibold mb-4">What We Offer</h2>
                <ul className="space-y-3">
                  {(job.benefits as string[]).map((ben, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 mt-0.5 shrink-0" />
                      <span className="text-muted-foreground">{ben}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Share */}
            <div className="pt-4 border-t border-border">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Share2 className="h-4 w-4" />
                  Share this position
                </div>
                <ShareButtons title={job.title} slug={job.slug} />
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Apply Card */}
            <Card className="sticky top-6">
              <CardContent className="pt-6 space-y-4">
                {isExpired ? (
                  <div className="text-center py-4">
                    <p className="text-sm font-medium text-muted-foreground">
                      Applications closed
                    </p>
                    {job.closingDate && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Deadline was {formatDate(job.closingDate)}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <Button size="lg" className="w-full" asChild>
                      <Link href={`/careers/${job.slug}/apply`}>
                        Apply for this Position
                      </Link>
                    </Button>
                    {job.closingDate && (
                      <p className="text-xs text-center text-muted-foreground">
                        Closing date: {formatDate(job.closingDate)}
                      </p>
                    )}
                  </>
                )}

                <div className="border-t border-border pt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Department</span>
                    <span className="font-medium">{job.department.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Work Mode</span>
                    <span className="font-medium">{workModeLabels[job.workMode]}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Experience</span>
                    <span className="font-medium">
                      {experienceLabels[job.experienceLevel] ?? job.experienceLevel}
                    </span>
                  </div>
                  {job.location && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Location</span>
                      <span className="font-medium">{job.location}</span>
                    </div>
                  )}
                  {job.publishedAt && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Posted</span>
                      <span className="font-medium">{formatDate(job.publishedAt)}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Company Info */}
            {company && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">About the Company</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-3">
                    {company.logo ? (
                      <img
                        src={company.logo}
                        alt={company.name}
                        className="h-10 w-10 rounded-lg object-contain border border-border"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-primary" />
                      </div>
                    )}
                    <div>
                      <p className="font-semibold">{company.name}</p>
                      {(company.city || company.state) && (
                        <p className="text-xs text-muted-foreground">
                          {[company.city, company.state, company.country]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                  {company.website && (
                    <Button variant="outline" size="sm" className="w-full" asChild>
                      <a href={company.website} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" />
                        Visit Website
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 text-center text-sm text-muted-foreground">
          <p>
            Powered by{" "}
            <span className="font-semibold text-foreground">HRFlow</span>
            {" "}&middot; Equal Opportunity Employer
          </p>
        </div>
      </footer>
    </div>
  );
}

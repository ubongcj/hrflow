export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md">
        {/* Branding */}
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary">
            <span className="text-lg font-bold text-primary-foreground">
              HR
            </span>
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
            HRFlow
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Human Resources Management Platform
          </p>
        </div>

        {/* Card wrapper */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          {children}
        </div>
      </div>
    </div>
  );
}

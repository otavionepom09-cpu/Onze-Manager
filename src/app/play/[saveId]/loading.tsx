export default function PlayLoading() {
  return (
    <main className="flex-1 p-6 md:p-8 space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-lg bg-muted/60" />
          <div className="h-4 w-80 rounded bg-muted/40" />
        </div>
        <div className="h-10 w-36 rounded-lg bg-muted/50" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-28 rounded-xl bg-muted/40 border border-border/50" />
        <div className="h-28 rounded-xl bg-muted/40 border border-border/50" />
        <div className="h-28 rounded-xl bg-muted/40 border border-border/50" />
      </div>
      <div className="h-96 rounded-xl bg-muted/30 border border-border/50" />
    </main>
  )
}

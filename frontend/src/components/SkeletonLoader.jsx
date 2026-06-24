function Shimmer({ className }) {
  return <div className={`animate-pulse bg-slate-200 rounded-lg ${className}`} />
}

function SkeletonDigest() {
  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-white">
      {/* Header strip */}
      <div className="bg-gradient-to-r from-slate-200 to-slate-300 animate-pulse h-12" />
      {/* Body */}
      <div className="px-5 py-5 space-y-3">
        <Shimmer className="h-3 w-32 mb-4" />
        <Shimmer className="h-3 w-full" />
        <Shimmer className="h-3 w-5/6" />
        <Shimmer className="h-3 w-4/6" />
        <Shimmer className="h-3 w-full" />
      </div>
    </div>
  )
}

function SkeletonEmailCard() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex">
        <div className="w-1 bg-slate-200 shrink-0 rounded-l-xl" />
        <div className="flex-1 px-4 py-3.5 flex items-center gap-3">
          {/* Avatar */}
          <div className="w-9 h-9 rounded-full bg-slate-200 animate-pulse shrink-0" />
          {/* Text lines */}
          <div className="flex-1 space-y-2">
            <Shimmer className="h-3 w-2/3" />
            <Shimmer className="h-2.5 w-1/3" />
          </div>
          {/* Time */}
          <Shimmer className="h-2.5 w-12 shrink-0" />
        </div>
      </div>
    </div>
  )
}

export default function SkeletonLoader() {
  return (
    <div className="flex gap-6 items-start">

      {/* Left column */}
      <div className="flex-1 min-w-0 space-y-6">
        {/* Section label */}
        <Shimmer className="h-3 w-28" />
        <SkeletonDigest />

        {/* Section label */}
        <Shimmer className="h-3 w-40" />

        {/* Email card skeletons */}
        <div className="space-y-3">
          <SkeletonEmailCard />
          <SkeletonEmailCard />
          <SkeletonEmailCard />
        </div>
      </div>

      {/* Right column — Insights skeleton */}
      <div className="w-80 shrink-0">
        <Shimmer className="h-3 w-20 mb-4" />
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-200 animate-pulse h-10" />
          <div className="p-4 space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="space-y-2">
                <Shimmer className="h-3 w-3/4" />
                <Shimmer className="h-2.5 w-full" />
                <Shimmer className="h-2.5 w-5/6" />
                <Shimmer className="h-2.5 w-2/3" />
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  )
}

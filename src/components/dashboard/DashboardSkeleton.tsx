import { Card } from "@/components/ui/card";
import { SkeletonLine } from "@/components/ui/loading-state";

export default function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="w-full max-w-xl space-y-3">
          <SkeletonLine className="h-3 w-32" />
          <SkeletonLine className="h-8 w-64" />
          <SkeletonLine className="h-4 w-full" />
        </div>
        <div className="flex gap-2">
          <SkeletonLine className="h-9 w-24" />
          <SkeletonLine className="h-9 w-28" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} padding="md">
            <SkeletonLine className="h-3 w-28" />
            <SkeletonLine className="mt-4 h-8 w-16" />
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card padding="md" className="space-y-4">
          <SkeletonLine className="h-5 w-48" />
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2 border-t border-[var(--color-border)] pt-4 first:border-t-0 first:pt-0">
              <SkeletonLine className="h-4 w-3/4" />
              <SkeletonLine className="h-3 w-1/2" />
            </div>
          ))}
        </Card>

        <Card padding="md" className="space-y-3">
          <SkeletonLine className="h-5 w-36" />
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonLine key={index} className="h-14 w-full" />
          ))}
        </Card>
      </div>
    </div>
  );
}

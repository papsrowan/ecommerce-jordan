import { Suspense } from "react";
import { OrderDetailView } from "./order-detail-view";
import { Skeleton } from "@/components/ui/skeleton";

export default function OrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      }
    >
      <OrderDetailView />
    </Suspense>
  );
}

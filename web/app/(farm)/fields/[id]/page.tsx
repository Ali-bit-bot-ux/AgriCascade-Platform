import { Suspense } from "react";
import { RequireAuth } from "@/components/farm/RequireAuth";
import { FieldPage } from "@/components/farm/FieldPage";

export default function Page() {
  return (
    <RequireAuth>
      <Suspense>
        <FieldPage />
      </Suspense>
    </RequireAuth>
  );
}

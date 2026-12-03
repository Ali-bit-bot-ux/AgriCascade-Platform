import { Suspense } from "react";
import { LoginPage } from "@/components/farm/LoginPage";

export default function Page() {
  return (
    <Suspense>
      <LoginPage />
    </Suspense>
  );
}

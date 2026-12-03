import { RequireAuth } from "@/components/farm/RequireAuth";
import { FieldsPage } from "@/components/farm/FieldsPage";

export default function Page() {
  return (
    <RequireAuth>
      <FieldsPage />
    </RequireAuth>
  );
}

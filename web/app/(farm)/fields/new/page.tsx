import { RequireAuth } from "@/components/farm/RequireAuth";
import { FieldEditor } from "@/components/farm/FieldEditor";

export default function Page() {
  return (
    <RequireAuth>
      <FieldEditor />
    </RequireAuth>
  );
}

import { FarmShell } from "@/components/farm/FarmShell";

export default function FarmLayout({ children }: { children: React.ReactNode }) {
  return <FarmShell>{children}</FarmShell>;
}

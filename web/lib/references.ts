import type { Advice } from "./schemas";

type Ref = Advice["references"][number];

// "Pittelkow, C. M., Linquist, B. A." -> "Pittelkow, 2015"
export function shortReference(ref: Ref): string {
  const first = ref.authors?.split(/[,;&]/)[0].trim() || ref.title;
  return ref.year === null ? first : `${first}, ${ref.year}`;
}

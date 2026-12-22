import { App } from "@/components/App";

// Opens the advice step directly, with the default field. The time machine links here.
export default function Page() {
  return <App initialStep={3} />;
}

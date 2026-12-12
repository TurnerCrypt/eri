import { Suspense } from "react";
import { StatementView } from "./StatementView";

export const metadata = { title: "Your Eri statement" };

export default function Page() {
  return (
    <Suspense>
      <StatementView />
    </Suspense>
  );
}

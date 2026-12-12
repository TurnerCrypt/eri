import { Suspense } from "react";
import { VerifyView } from "./VerifyView";

export const metadata = { title: "Verify an Eri statement" };

export default function Page() {
  return (
    <Suspense>
      <VerifyView />
    </Suspense>
  );
}

import { Suspense } from "react";
import LockeView from "./locke";

export default function Page() {
  return (
    <Suspense fallback={<main className="shell"><p className="muted">Cargando…</p></main>}>
      <LockeView />
    </Suspense>
  );
}

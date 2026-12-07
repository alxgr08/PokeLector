import { notFound } from "next/navigation";
import { CapturePreview } from "./preview";

export default async function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  // Fixtures solo en el servidor de desarrollo; no entran en el modelo API ni en Players.
  const { capturePlayers, captureRecords, captureLocations } = await import("../../../../tests/fixtures/captures");
  return <CapturePreview players={capturePlayers} records={captureRecords} locations={captureLocations} />;
}

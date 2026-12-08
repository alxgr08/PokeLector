import { notFound } from "next/navigation";
import { SocialPreview } from "./preview";

export default async function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  const { socialProfiles } = await import("../../../../tests/fixtures/social-profile");
  return <SocialPreview profiles={socialProfiles} />;
}

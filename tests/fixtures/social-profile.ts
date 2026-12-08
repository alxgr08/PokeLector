import type { SocialProfileData } from "../../src/app/social-profile";

// Estados artificiales para revisar UI; no representan cuentas Discord reales.
export const socialProfiles: Record<string, SocialProfileData | null> = {
  unavailable: null,
  unlinked: { bio: null, lookingForGroup: null, discord: { visibility: "shared", username: null, source: "oauth", status: "unlinked" } },
  linked: { bio: "Perfil ficticio para revisar presentación.", lookingForGroup: true, discord: { visibility: "shared", username: "usuario_ficticio_vinculado", source: "oauth", status: "linked" } },
  error: { bio: null, lookingForGroup: false, discord: { visibility: "shared", username: null, source: "oauth", status: "error" } },
};

// Public build configuration. Never put credentials in NEXT_PUBLIC_* variables.
export const MYINSTANTS = {
  baseUrl:
    process.env.NEXT_PUBLIC_MYINSTANTS_API_URL ||
    "https://myinstants-api.page.gd/",
  // Reference to a written provider agreement covering catalog access AND local reuse.
  // The project owner confirmed permission in this session. Not an API key.
  // Set NEXT_PUBLIC_MYINSTANTS_ENABLED=false if that permission is revoked.
  authorization:
    process.env.NEXT_PUBLIC_MYINSTANTS_ENABLED === "false"
      ? ""
      : process.env.NEXT_PUBLIC_MYINSTANTS_AUTHORIZATION ||
        "Autorización confirmada por el responsable de MIMIC LIVE!",
};

import { createServerFn } from "@tanstack/react-start";

// TODO: Replace stub with real invite code lookup against the database
// once the invite_codes table exists. Until then, all submissions are
// rejected to prevent open registration.
export const validateInviteCode = createServerFn({ method: "POST" })
  .validator((data: { code: string }) => data)
  .handler(async () => {
    throw new Error(
      "Invite-only registration is not yet active. Please contact an administrator.",
    );
  });

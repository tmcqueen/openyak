import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./database"; // your drizzle instance
import { user, session, account, verification } from "./auth-schema"
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite",
  }),
  emailAndPassword: {
    enabled: true,
    schema: {
      user,
      session,
      account,
      verification
    }
  },
});

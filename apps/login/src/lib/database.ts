import { drizzle } from 'drizzle-orm/d1';
import { env } from "cloudflare:workers";
import { defineConfig } from 'drizzle-kit';

// export interface Env {
//   openyak_authdb: D1Database;
// }

export const db = drizzle(env.openyak_authdb);

// export default {
//   async fetch(request: Request, env: Env) {
//     const db = drizzle(env.CLOUDFLARE_DATABASE_ID);
//     const result = await db.select().from(users).all()
//     return Response.json(result);
//   },
// };
export default defineConfig({
  out: './drizzle',
  schema: './src/db/schema.ts',
  dialect: 'sqlite',
  driver: 'd1-http',
  dbCredentials: {
    accountId: env.CLOUDFLARE_ACCOUNT_ID!,
    databaseId: env.CLOUDFLARE_DATABASE_ID!,
    token: env.CLOUDFLARE_D1_TOKEN!,
  },
});
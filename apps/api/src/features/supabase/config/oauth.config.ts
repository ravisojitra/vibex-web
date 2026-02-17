import { config } from "dotenv";

config({ path: ".env.local" });

/**
 * Supabase OAuth Configuration
 * Used for user authentication to access their Supabase account
 * Reference: https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration
 */
export const SUPABASE_OAUTH_CONFIG = {
  clientId: process.env.SUPABASE_CLIENT_ID!,
  clientSecret: process.env.SUPABASE_CLIENT_SECRET!,
  redirectUri: `${process.env.BETTER_AUTH_URL || "http://localhost:3001"}/supabase/callback`,
  scopes: ["all"],
  authorizeUrl: "https://api.supabase.com/v1/oauth/authorize",
  tokenUrl: "https://api.supabase.com/v1/oauth/token",
  apiBaseUrl: "https://api.supabase.com/v1",
};

// Validate required config
if (!SUPABASE_OAUTH_CONFIG.clientId || !SUPABASE_OAUTH_CONFIG.clientSecret) {
  console.warn(
    "⚠️  Supabase OAuth credentials not set. Supabase authentication will fail."
  );
}

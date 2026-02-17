import { config } from "dotenv";

config({ path: ".env.local" });

/**
 * GitHub OAuth Configuration
 * Used for user authentication and authorization
 */
export const GITHUB_OAUTH_CONFIG = {
  clientId: process.env.GITHUB_APP_CLIENT_ID!,
  clientSecret: process.env.GITHUB_APP_CLIENT_SECRET!,
  redirectUri: `${process.env.BETTER_AUTH_URL || "http://localhost:3001"}/github/callback`,
  scopes: ["repo", "user:email", "workflow"],
  authorizeUrl: "https://github.com/login/oauth/authorize",
  tokenUrl: "https://github.com/login/oauth/access_token",
  apiBaseUrl: "https://api.github.com",
};

// Validate required config
if (!GITHUB_OAUTH_CONFIG.clientId || !GITHUB_OAUTH_CONFIG.clientSecret) {
  console.warn(
    "⚠️  GitHub OAuth credentials not set. GitHub authentication will fail."
  );
}

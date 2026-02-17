import { config } from "dotenv";

config({ path: ".env.local" });

/**
 * GitHub App Configuration
 * Used for user authentication via installation
 */
export const GITHUB_APP_CONFIG = {
  appId: process.env.GITHUB_APP_ID!,
  appName: process.env.GITHUB_APP_NAME || "vibex",
  clientId: process.env.GITHUB_APP_CLIENT_ID!,
  clientSecret: process.env.GITHUB_APP_CLIENT_SECRET!,
  privateKey: process.env.GITHUB_APP_PRIVATE_KEY!,
  webhookSecret: process.env.GITHUB_APP_WEBHOOK_SECRET!,
  installUrl: `https://github.com/apps/${process.env.GITHUB_APP_NAME || "vibex"}/installations/new`,
  apiBaseUrl: "https://api.github.com",
};

// Validate required config
if (!GITHUB_APP_CONFIG.appId) {
  console.warn(
    "⚠️  GITHUB_APP_ID is not set. GitHub App features will not work. Please set it in .env.local"
  );
}

if (!GITHUB_APP_CONFIG.clientId || !GITHUB_APP_CONFIG.clientSecret) {
  console.warn(
    "⚠️  GitHub App OAuth credentials not set. Installation flow will fail."
  );
}

if (!GITHUB_APP_CONFIG.privateKey) {
  console.warn(
    "⚠️  GITHUB_APP_PRIVATE_KEY is not set. Installation tokens cannot be generated."
  );
}

if (!GITHUB_APP_CONFIG.webhookSecret) {
  console.warn(
    "⚠️  GITHUB_APP_WEBHOOK_SECRET is not set. Webhook verification will fail."
  );
}

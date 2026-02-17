import { config } from "dotenv";

config({ path: ".env.local" });

/**
 * Admin GitHub Configuration
 * Used for creating repositories in the admin account before transferring to users
 */
export const ADMIN_GITHUB_CONFIG = {
  // Admin's GitHub username
  username: process.env.ADMIN_GITHUB_USERNAME!,
  email: process.env.ADMIN_GITHUB_EMAIL!,
};

if (!ADMIN_GITHUB_CONFIG.username) {
  console.warn(
    "⚠️  ADMIN_GITHUB_USERNAME is not set. Project creation will fail. Please set it in .env.local"
  );
}

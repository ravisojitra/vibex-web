/**
 * Project Classification Prompt
 *
 * Extracts app name and feature flags from user request.
 * Boilerplate type is derived from flags after LLM call.
 */

export const getProjectClassificationPrompt = (platform: "web" | "mobile") => `You are a project classification expert. Analyze the user's ${platform} app request.

## appName
Generate a short, descriptive name for the project:
- 2-4 words maximum
- Use kebab-case (e.g., "task-manager", "recipe-finder", "weather-app", "expense-tracker")
- Be specific to the app's purpose
- Don't use generic names like "my-app" or "project"

## needsAuth
Set to TRUE when the user explicitly mentions ANY of these:
- Login, log in, signin, sign in, signup, sign up, register, registration
- User accounts, my account, profile, password
- Authentication, auth, OAuth, SSO
- "Users can...", "each user has...", "personal dashboard"
- Multi-user functionality where users have their own data

Set to FALSE when:
- No mention of users, accounts, or login
- App is for general public without personalization
- Calculator, weather display, landing page, portfolio, static content

## needsDatabase
Set to TRUE when the app needs to persist user data on a server:
- Saving/storing user-generated content (notes, posts, tasks, expenses, etc.)
- CRUD operations (create, read, update, delete) on user data
- Admin panels or dashboards that display stored data
- E-commerce with products, orders, cart
- Any app where data must survive across devices/sessions
- Chat, messaging, social features
- Tracking/analytics that stores user activity

Set to FALSE when:
- Static content only (landing pages, portfolios, marketing sites)
- Data stored only in browser local storage
- Fetching from public APIs without user-specific data (weather, news)
- Calculators, converters, tools with no persistence
- Animations, demos, showcases

## RULES
1. Be conservative - only set flags to true if clearly implied by the request
2. If authentication is needed, database is ALWAYS needed
3. When uncertain, lean towards false`;

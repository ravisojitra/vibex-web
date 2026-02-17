import { sql, type InferSelectModel } from "drizzle-orm";
import { pgTable, text, timestamp, boolean, integer, pgEnum, jsonb, index, unique, uuid, primaryKey, foreignKey } from "drizzle-orm/pg-core";
import { user } from "../../auth-schema";

// Export auth schema tables for Better Auth
export * from '../../auth-schema';

// Define enums first
export const projectTypeEnum = pgEnum("project_type", ["web", "mobile"]);
export const projectStatusEnum = pgEnum("project_status", ["active", "archived", "deleted"]);
export const projectVisibilityEnum = pgEnum("project_visibility", ["private", "public", "team"]);
export const deploymentStatusEnum = pgEnum("deployment_status", [
    "deploying",
    "ready",
    "error",
    "none"
]);

export const connectionStatusEnum = pgEnum("connection_status", ["active", "revoked", "expired"]);

// ============================================
// BILLING ENUMS
// ============================================

export const planIntervalEnum = pgEnum("plan_interval", ["monthly", "yearly"]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
    "active",       // Currently active and paid
    "cancelled",    // User cancelled, access until period end
    "expired",      // Period ended, no renewal
    "on_hold",      // Payment failed, grace period
    "pending",      // Checkout initiated, not yet paid
]);

export const transactionStatusEnum = pgEnum("transaction_status", [
    "pending",      // Payment initiated
    "succeeded",    // Payment successful
    "failed",       // Payment failed
    "cancelled",    // Payment cancelled
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
    "subscription",     // Subscription payment (initial or renewal)
    "topup",           // Add-on credits purchase
    "plan_change",     // Upgrade/downgrade payment difference
    "usage",           // Token consumption (for detailed tracking)
    "bonus",           // Promotional token grants
    "adjustment",      // Manual admin adjustments
]);

// ============================================
// USER CONFIG
// ============================================

// Billing address type for userConfig
export interface BillingAddress {
    street: string;
    city: string;
    state: string;
    zipcode: string;
    country: string; // ISO alpha-2 code (e.g., "US", "IN")
}

export const userConfig = pgTable("user_config", {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().unique(),
    dodoCustomerId: text("dodo_customer_id"),
    tokenBalance: integer("token_balance").notNull().default(0),
    freeTokensGranted: boolean("free_tokens_granted").notNull().default(false),

    // Billing address (stored once, reused for all purchases)
    billingAddress: jsonb("billing_address").$type<BillingAddress>(),

    // GitHub App Installation (for user's GitHub)
    githubAppInstallationId: text("github_app_installation_id"),
    githubUsername: text("github_username"),
    githubUserId: text("github_user_id"),
    githubAppConnectedAt: timestamp("github_app_connected_at"),

    // User access token from "OAuth during installation"
    githubUserAccessToken: text("github_user_access_token"),
    githubUserRefreshToken: text("github_user_refresh_token"),
    githubUserTokenExpiresAt: timestamp("github_user_token_expires_at"),

    // Vercel Integration
    vercelAccessToken: text("vercel_access_token"),
    vercelTokenAddedAt: timestamp("vercel_token_added_at"),
}, (table) => [
    index("user_config_user_idx").on(table.userId),
]);

// ============================================
// BILLING TABLES
// ============================================

/**
 * Plans - All subscription plans (monthly and yearly)
 */
export const plans = pgTable("plans", {
    id: uuid("id").primaryKey().defaultRandom(),

    // Plan identity
    name: text("name").notNull(),                           // "Starter", "Pro", "Enterprise"
    description: text("description"),

    // Pricing
    priceInCents: integer("price_in_cents").notNull(),      // e.g., 2500 for $25
    currency: text("currency").notNull().default("USD"),
    interval: planIntervalEnum("interval").notNull(),
    creditsIncluded: integer("credits_included").notNull(),
    dodoProductId: text("dodo_product_id").notNull().unique(),
    features: jsonb("features").$type<string[]>().default([]),
    isActive: boolean("is_active").notNull().default(true),
    isPopular: boolean("is_popular").notNull().default(false),
    displayOrder: integer("display_order").default(0),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
        .notNull()
        .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .notNull()
        .default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
    index("plans_interval_idx").on(table.interval),
    index("plans_active_idx").on(table.isActive),
    index("plans_display_order_idx").on(table.displayOrder),
]);

/**
 * Subscriptions - User subscription status and tracking
 */
export const subscriptions = pgTable("subscriptions", {
    id: uuid("id").primaryKey().defaultRandom(),

    // References
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
        .notNull()
        .references(() => plans.id),
    // Pending plan for scheduled downgrades (applied at period end)
    pendingPlanId: uuid("pending_plan_id")
        .references(() => plans.id, { onDelete: "set null" }),

    // Dodo Payments references
    dodoSubscriptionId: text("dodo_subscription_id").notNull().unique(),
    status: subscriptionStatusEnum("status").notNull().default("pending"),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    nextBillingDate: timestamp("next_billing_date", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancellationReason: text("cancellation_reason"),

    // Plan change tracking (for upgrade/downgrade flows)
    planChangeType: text("plan_change_type"), // 'upgrade' | 'downgrade' | null
    planChangeInitiatedAt: timestamp("plan_change_initiated_at", { withTimezone: true }),
    pendingUpgradePaymentId: text("pending_upgrade_payment_id"), // Idempotency key for upgrade

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
        .notNull()
        .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .notNull()
        .default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
    index("subscriptions_user_idx").on(table.userId),
    index("subscriptions_status_idx").on(table.status),
    index("subscriptions_plan_idx").on(table.planId),
]);

/**
 * Transactions - All payment and token transactions
 * Tracks both payment events (subscription, topup) and token balance changes
 */
export const transactions = pgTable("transactions", {
    id: uuid("id").primaryKey().defaultRandom(),

    // References
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id")
        .references(() => subscriptions.id),
    type: transactionTypeEnum("type").notNull(),
    status: transactionStatusEnum("status").notNull().default("pending"),
    amountInCents: integer("amount_in_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    creditsGranted: integer("credits_granted").notNull().default(0),

    // Token balance tracking
    tokensChanged: integer("tokens_changed").notNull().default(0), // Positive=credit, negative=debit
    balanceBefore: integer("balance_before"),
    balanceAfter: integer("balance_after"),

    // Dodo payment references
    dodoPaymentId: text("dodo_payment_id"),
    dodoCheckoutSessionId: text("dodo_checkout_session_id"),

    // Metadata
    description: text("description"),
    metadata: jsonb("metadata").$type<Record<string, any>>().default({}),

    // Idempotency key for webhook duplicate protection
    idempotencyKey: text("idempotency_key").unique(),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
        .notNull()
        .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .notNull()
        .default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
    index("transactions_user_idx").on(table.userId),
    index("transactions_status_idx").on(table.status),
    index("transactions_type_idx").on(table.type),
    index("transactions_created_idx").on(table.createdAt),
    index("transactions_subscription_idx").on(table.subscriptionId),
    index("transactions_idempotency_key_idx").on(table.idempotencyKey),
]);

export const designSystems = pgTable("design_systems", {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    designSystem: text("design_system").notNull(),
    websiteUrl: text("website_url").notNull(),
    isInternal: boolean("is_internal").notNull().default(false),
    metadata: jsonb("metadata").$type<Record<string, any>>().notNull().default({}),
    createdAt: timestamp("createdAt").notNull(),
    updatedAt: timestamp("updatedAt").notNull(),
});

export const userDesignSystems = pgTable("user_design_systems", {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    designSystemId: uuid("design_system_id")
        .notNull()
        .references(() => designSystems.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").notNull(),
    updatedAt: timestamp("updatedAt").notNull(),
});

export const projects = pgTable(
    "projects",
    {
        id: uuid("id")
            .primaryKey()
            .defaultRandom(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        description: text("description"),
        projectType: projectTypeEnum("project_type").notNull().default("web"),
        framework: text("framework"),
        visibility: projectVisibilityEnum("visibility").notNull().default("private"),

        // Sandbox and deployment
        sandboxId: text("sandbox_id"),
        boilerplate: text("boilerplate").default("web-ui-only"),
        githubOrg: text("github_org"),
        gitRepositoryUrl: text("git_repository_url"), // Current active repo URL
        gitBranch: text("git_branch").default("main"),
        relaceRepoId: text("relace_repo_id"), // Relace repository ID for code storage (source of truth)
        previewUrl: text("preview_url"),

        //vercel deployment data 
        deploymentUrl: text("deployment_url"),
        lastDeployedAt: timestamp("last_deployed_at", { withTimezone: true }),

        // project config
        designSystemId: uuid("design_system_id")
            .references(() => designSystems.id, { onDelete: "cascade" }),
        prd: text("prd"),
        transferredAt: timestamp("transferred_at"), // When transferred to user

        // Template related
        isTemplate: boolean("is_template").notNull().default(false),
        thumbnailPath: text("thumbnail_path"),

        // Configuration
        metadata: jsonb("metadata").$type<Record<string, any>>().default({}),
        projectContext: text("project_context"),

        // Timestamps
        createdAt: timestamp("created_at", { withTimezone: true })
            .default(sql`CURRENT_TIMESTAMP`)
            .notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .default(sql`CURRENT_TIMESTAMP`)
            .notNull(),
    },
    (table) => [
        index("projects_id_idx").on(table.id),
        index("projects_user_idx").on(table.userId),
        index("projects_type_idx").on(table.projectType),
        index("projects_is_template_idx").on(table.isTemplate),
        index("projects_created_at_idx").on(table.createdAt),
    ]
);

export const message = pgTable("Message_v2", {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    projectId: uuid("project_id")
        .notNull()
        .references(() => projects.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    parts: jsonb("parts").notNull(),
    attachments: jsonb("attachments").notNull(),
    createdAt: timestamp("createdAt").notNull(),
    // Git commit tracking for assistant messages
    gitCommitSha: text("git_commit_sha"), // SHA of the commit if this message resulted in code changes
    metadata: jsonb("metadata").$type<Record<string, any>>().notNull().default({}),
    usage: jsonb("usage").$type<Record<string, any>>(),
});

export const stream = pgTable(
    "Stream",
    {
        id: uuid("id").notNull().defaultRandom(),
        projectId: uuid("project_id").notNull(),
        createdAt: timestamp("createdAt").notNull(),
    },
    (table) => [
        primaryKey({ columns: [table.id] }),
        foreignKey({
            columns: [table.projectId],
            foreignColumns: [projects.id],
        }),
    ]
);

export const supabaseConnections = pgTable(
    "supabase_connections",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),

        // OAuth tokens (encrypted at application level before storage)
        accessToken: text("access_token").notNull(),
        refreshToken: text("refresh_token"),
        tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),

        // Supabase user info (from OAuth)
        organizationId: text("organization_id").notNull(), // User's Supabase account ID
        organizationName: text("organization_name"), // User's Supabase account ID

        // Connection metadata
        connectedAt: timestamp("connected_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        revokedAt: timestamp("revoked_at", { withTimezone: true }),

        // Timestamps
        createdAt: timestamp("created_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (table) => [
        index("supabase_connections_user_idx").on(table.userId),
        index("supabase_connections_revoked_idx").on(table.revokedAt),
        unique("supabase_connections_user_org_unique").on(table.userId, table.organizationId),
    ]
);

export const projectDatabaseBindings = pgTable(
    "project_database_bindings",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        projectId: uuid("project_id")
            .notNull()
            .references(() => projects.id, { onDelete: "cascade" }),
        provider: text("provider").notNull().default("supabase"),
        isCloudDatabase: boolean("is_cloud_database").notNull().default(false),

        // Supabase-specific fields (nullable for other providers)
        supabaseProjectId: text("supabase_project_id"), // Reference to supabase_projects_registry
        supabaseProjectRef: text("supabase_project_ref"),
        supabaseConnectionId: uuid("supabase_connection_id")
            .references(() => supabaseConnections.id, { onDelete: "set null" }),

        // Connection details (stored per binding for quick access)
        supabaseUrl: text("supabase_url"),
        publishableKey: text("publishable_key"), // Encrypted

        // Binding metadata
        isPrimary: boolean("is_primary").notNull().default(true), // Primary DB for this project
        connectedAt: timestamp("connected_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        disconnectedAt: timestamp("disconnected_at", { withTimezone: true }),

        // Configuration
        metadata: jsonb("metadata").$type<Record<string, any>>().default({}),

        // Timestamps
        createdAt: timestamp("created_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (table) => [
        index("project_db_bindings_project_idx").on(table.projectId),
        index("project_db_bindings_primary_idx").on(table.isPrimary),
        index("project_db_bindings_connection_idx").on(table.supabaseConnectionId),
        index("project_db_bindings_disconnected_idx").on(table.disconnectedAt),
        // Unique constraint on projectId and supabaseConnectionId to prevent duplicate bindings
        // Note: This allows multiple rows with NULL supabaseConnectionId (platform-managed)
        // A partial unique index is created in migration to ensure one active binding per project
        unique("project_connection_unique").on(table.projectId, table.supabaseConnectionId),
    ]
);

// Working memory for agents
export const workingMemory = pgTable("working_memory", {
    id: text("id").primaryKey(),
    scope: text("scope").notNull(),
    projectId: uuid("project_id")
        .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id"),
    content: text("content").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
});

// ============================================
// CUSTOM ACTIONS
// ============================================

/**
 * Custom Actions - User-created action templates
 * Synced between devices for logged-in users
 */
export const customActions = pgTable(
    "custom_actions",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),

        // Action definition
        name: text("name").notNull(),
        description: text("description").notNull(),
        icon: text("icon").notNull().default("star"),
        category: text("category").notNull().default("custom"),
        keywords: jsonb("keywords").$type<string[]>().notNull().default([]),

        // Input configuration
        inputHint: text("input_hint").notNull(),
        inputExamples: jsonb("input_examples").$type<string[]>(),

        // Prompt configuration
        promptTemplate: text("prompt_template").notNull(),
        systemInstructions: text("system_instructions"),

        // Timestamps
        createdAt: timestamp("created_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (table) => [
        index("custom_actions_user_idx").on(table.userId),
        index("custom_actions_category_idx").on(table.category),
    ]
);

/**
 * Action Preferences - User's recent actions
 */
export const actionPreferences = pgTable(
    "action_preferences",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),

        recentActions: jsonb("recent_actions").$type<string[]>().notNull().default([]),

        updatedAt: timestamp("updated_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (table) => [
        unique("action_preferences_user_unique").on(table.userId),
    ]
);

export type CustomAction = typeof customActions.$inferSelect;
export type ActionPreferences = typeof actionPreferences.$inferSelect;

// ============================================
// PROJECT CONNECTIONS & INTEGRATIONS
// ============================================

/**
 * Project Connections - API Key based integrations
 * Stores encrypted API keys with projectIds array for binding to multiple projects
 */
export const projectConnections = pgTable(
    "project_connections",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        integrationId: text("integration_id").notNull(),
        projectIds: jsonb("project_ids").$type<string[]>().notNull().default([]),
        encryptedCredentials: text("encrypted_credentials").notNull(),
        encryptionKeyId: text("encryption_key_id").notNull(),
        encryptionIv: text("encryption_iv").notNull(),
        status: connectionStatusEnum("status").notNull().default("active"),
        lastValidatedAt: timestamp("last_validated_at", { withTimezone: true }),
        isValid: boolean("is_valid"),
        createdAt: timestamp("created_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (table) => [
        index("project_connections_user_idx").on(table.userId),
        index("project_connections_integration_idx").on(table.integrationId),
        index("project_connections_status_idx").on(table.status),
    ]
);

/**
 * Project Integrations - OAuth/MCP based integrations
 * Stores OAuth tokens with flexible metadata for any provider
 */
export const projectIntegrations = pgTable(
    "project_integrations",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),

        // Integration identifier (e.g., "notion", "linear")
        integrationId: text("integration_id").notNull(),

        // Projects this integration is bound to
        projectIds: jsonb("project_ids").$type<string[]>().notNull().default([]),

        // OAuth tokens
        accessToken: text("access_token").notNull(),
        refreshToken: text("refresh_token"),
        tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),

        // Flexible metadata for provider-specific data
        metadata: jsonb("metadata").notNull().default({}),

        // Status tracking
        status: connectionStatusEnum("status").notNull().default("active"),
        connectedAt: timestamp("connected_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        revokedAt: timestamp("revoked_at", { withTimezone: true }),

        // Timestamps
        createdAt: timestamp("created_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
        updatedAt: timestamp("updated_at", { withTimezone: true })
            .notNull()
            .default(sql`CURRENT_TIMESTAMP`),
    },
    (table) => [
        index("project_integrations_user_idx").on(table.userId),
        index("project_integrations_integration_idx").on(table.integrationId),
        index("project_integrations_status_idx").on(table.status),
        unique("project_integrations_user_integration_unique").on(table.userId, table.integrationId),
    ]
);

export type ProjectConnection = typeof projectConnections.$inferSelect;
export type ProjectIntegration = typeof projectIntegrations.$inferSelect;

export type UserConfig = typeof userConfig.$inferSelect;
export type Projects = typeof projects.$inferSelect;
export type Project = InferSelectModel<typeof projects>;
export type DBMessage = InferSelectModel<typeof message>;
export type Stream = InferSelectModel<typeof stream>;

export type SupabaseConnection = typeof supabaseConnections.$inferSelect;
export type ProjectDatabaseBinding = typeof projectDatabaseBindings.$inferSelect;
export type WorkingMemory = typeof workingMemory.$inferSelect;

// Billing types
export type Plan = typeof plans.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;

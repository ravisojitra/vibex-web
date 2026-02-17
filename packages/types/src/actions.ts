/**
 * Action Categories
 */
export type ActionCategory =
    | "design"
    | "accessibility"
    | "seo"
    | "content"
    | "i18n"
    | "performance"
    | "deploy"
    | "database"
    | "payments"
    | "email"
    | "ai"
    | "mobile"
    | "suggestions"
    | "custom"
    | "recent";

/**
 * Action type
 */
export type ActionType = "system" | "dynamic" | "custom";

/**
 * Base action interface
 */
export interface Action {
    id: string;
    type: ActionType;
    name: string;
    description: string;
    icon: string;
    category: ActionCategory;
    keywords: string[];
    inputHint: string;
    inputExamples?: string[];
    promptTemplate: string;
    systemInstructions?: string;
    requiredIntegration?: string;
    isEditable: boolean;
}

/**
 * Selected action in textarea (state)
 */
export interface SelectedAction {
    action: Action;
    userInput: string;
}

/**
 * Custom action (user-created) - base interface
 */
export interface CustomAction extends Action {
    type: "custom";
    createdAt: string;
    updatedAt: string;
}

/**
 * Custom action with user ID (API version)
 */
export interface CustomActionData extends Action {
    type: "custom";
    userId: string;
    createdAt: Date;
    updatedAt: Date;
}

/**
 * Action reference in message parts
 */
export interface ActionReferencePart {
    type: "data-action-reference";
    data: {
        actionId: string;
        actionName: string;
        actionIcon: string;
        category?: ActionCategory;
        promptTemplate: string;
        systemInstructions?: string;
        userInput: string;
    };
}

/**
 * Storage interface for preferences
 */
export interface ActionPreferences {
    recentActions: Array<{
        actionId: string;
        timestamp: string;
    }>;
    customActions: CustomAction[];
}

/**
 * Action preferences data (API version)
 */
export interface ActionPreferencesData {
    recentActions: string[];
}

/**
 * Category metadata
 */
export interface ActionCategoryMeta {
    id: ActionCategory;
    label: string;
    description: string;
    icon: string;
}

/**
 * Sync response
 */
export interface ActionsSyncResponse {
    customActions: CustomActionData[];
    recentActions: string[];
}

/**
 * Create action input
 */
export interface CreateCustomActionInput {
    userId: string;
    name: string;
    description: string;
    icon?: string;
    category?: string;
    keywords?: string[];
    inputHint: string;
    inputExamples?: string[];
    promptTemplate: string;
    systemInstructions?: string;
}

/**
 * Update action input
 */
export interface UpdateCustomActionInput
    extends Partial<Omit<CreateCustomActionInput, "userId">> {
    id: string;
    userId: string;
}

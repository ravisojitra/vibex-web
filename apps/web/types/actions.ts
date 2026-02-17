// Re-export all action types from shared package
export type {
    ActionCategory,
    ActionType,
    Action,
    SelectedAction,
    CustomAction,
    CustomActionData,
    ActionReferencePart,
    ActionPreferences,
    ActionPreferencesData,
    ActionCategoryMeta,
    ActionsSyncResponse,
    CreateCustomActionInput,
    UpdateCustomActionInput,
} from "@vibex/types";

// Re-export ACTION_CATEGORIES from constants
export { ACTION_CATEGORIES } from "@vibex/constants";

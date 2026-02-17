// Re-export all error types from shared package
export type {
    ErrorType,
    Surface,
    ErrorCode,
    ErrorVisibility,
} from "@vibex/types";

export {
    visibilityBySurface,
    ChatSDKError,
    getMessageByErrorCode,
    getStatusCodeByType,
} from "@vibex/types";

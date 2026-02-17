// Re-export shared types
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

// API-specific error class (kept locally for backwards compatibility)
import type { ErrorType, Surface, ErrorCode } from "@vibex/types";
import { visibilityBySurface, getMessageByErrorCode, getStatusCodeByType } from "@vibex/types";

export class APIError extends Error {
    type: ErrorType;
    surface: Surface;
    statusCode: number;

    constructor(errorCode: ErrorCode, cause?: string) {
        super();

        const [type, surface] = errorCode.split(":");

        this.type = type as ErrorType;
        this.cause = cause;
        this.surface = surface as Surface;
        this.message = getMessageByErrorCode(errorCode);
        this.statusCode = getStatusCodeByType(this.type);
    }

    toResponse() {
        const code: ErrorCode = `${this.type}:${this.surface}`;
        const visibility = visibilityBySurface[this.surface];

        const { message, cause, statusCode } = this;

        if (visibility === "log") {
            console.error({
                code,
                message,
                cause,
            });

            return Response.json(
                { code: "", message: "Something went wrong. Please try again later." },
                { status: statusCode }
            );
        }

        return Response.json({ code, message, cause }, { status: statusCode });
    }
}

// Export router
export { chatRouter } from "./routes";

// Export actions
export {
    createStreamId,
    getChatByIdAction,
    getMessagesByProjectIdAction,
    saveMessages,
    updateProjectVisibilityAction,
    getMessageByIdAction,
    deleteTrailingMessagesAction,
} from "./chat.actions";

// Export service
export { createChatStream, getStreamContext } from "./chat.service";

// Export schemas and types
export {
    createChatSchema,
    type CreateChatInput,
} from "./chat.schemas";

// Export types
export type { ChatMessage, Attachment } from "./chat.types";


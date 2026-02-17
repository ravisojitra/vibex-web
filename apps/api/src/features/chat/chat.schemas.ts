import { z } from "zod";

export const createChatSchema = z.object({
    projectId: z.string(),
    message: z.any(), // UIMessage type from AI SDK
    selectedChatModel: z.string(),
    selectedVisibilityType: z.enum(["public", "private"]).default("private"),
    messages: z.array(z.any())
});

export type CreateChatInput = z.infer<typeof createChatSchema>;


import { z } from "zod";

export const saveTokenSchema = z.object({
    token: z.string().min(1, "Vercel token is required"),
});

export type SaveTokenInput = z.infer<typeof saveTokenSchema>;

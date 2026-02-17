import { z } from "zod";

export const createConnectionSchema = z.object({
    integrationId: z.string().min(1, "Integration ID is required"),
    credentials: z.record(z.string(), z.string()).refine(
        (creds) => Object.keys(creds).length > 0,
        "At least one credential is required"
    ),
});

export const updateConnectionSchema = z.object({
    credentials: z.record(z.string(), z.string()).optional(),
}).refine(
    (data) => data.credentials,
    "Credentials must be provided"
);

export const bindIntegrationSchema = z.object({
    integrationDbId: z.string().uuid("Invalid integration ID"),
});

export type CreateConnectionInput = z.infer<typeof createConnectionSchema>;
export type UpdateConnectionInput = z.infer<typeof updateConnectionSchema>;
export type BindIntegrationInput = z.infer<typeof bindIntegrationSchema>;

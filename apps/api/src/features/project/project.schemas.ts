import { z } from "zod";

export const createProjectSchema = z.object({
    id: z.string().min(1, "Project id is required"),
    selectedPlatform: z.enum(["web", "mobile", "fullstack"]).default("web"),
    selectedVisibilityType: z.enum(["private", "public", "team"]).default("private"),
    selectedChatModel: z.string().optional(),
    message: z.any().optional(),
});

export const updateProjectSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    projectType: z.enum(["web", "mobile", "fullstack"]).optional(),
    framework: z.string().optional(),
    visibility: z.enum(["private", "public", "team"]).optional(),
    githubOrg: z.string().optional(),
    gitRepositoryUrl: z.string().url().optional(),
    gitBranch: z.string().optional(),
    projectContext: z.string().optional(),
    metadata: z.record(z.string(), z.any()).optional(),
    sandboxId: z.string().optional(),
    deploymentUrl: z.string().url().optional(),
    previewUrl: z.string().url().optional(),
    gitOwner: z.string().optional(),
    pushedToUserGithub: z.boolean().optional(),
    designSystemId: z.string().optional(),
    prd: z.string().optional(),
    boilerplate: z.string().optional(),
});

export const projectIdSchema = z.object({
    id: z.string().min(1, "Project ID is required"),
});

export const extractDesignSystemSchema = z.object({
    url: z.string().url("Valid URL is required"),
});

export const saveEnvironmentVariablesSchema = z.object({
    environmentVariables: z.record(z.string(), z.string()).describe('Environment variables to save'),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ProjectIdParams = z.infer<typeof projectIdSchema>;
export type ExtractDesignSystemInput = z.infer<typeof extractDesignSystemSchema>;
export type SaveEnvironmentVariablesInput = z.infer<typeof saveEnvironmentVariablesSchema>;


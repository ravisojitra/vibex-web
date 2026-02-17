import { eq, and, desc, gt, lt, type SQL, inArray, or } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { APIError } from "@/lib/errors";
import { message, projects, stream, type Project, type DBMessage, type User } from "@/lib/schema";

/**
 * Create a new project
 */
export async function createProject(data: {
    id: string,
    userId: string,
    name: string,
    visibility: "public" | "private"
}): Promise<Project> {
    try {
        const [project] = await db
            .insert(projects)
            .values({
                ...data,
            })
            .returning();

        if (!project) {
            throw new APIError("bad_request:database", "Failed to create project");
        }
        return project;
    } catch (error) {
        console.error("Failed to create project:", error);
        throw new APIError("bad_request:database", "Failed to create project");
    }
}

/**
 * Get a single project by ID
 */
export async function getProjectByIdAction(
    id: string,
): Promise<Project> {
    try {
        const [project] = await db
            .select()
            .from(projects)
            .where(eq(projects.id, id));

        if (!project) {
            throw new APIError(
                "not_found:project",
                "Project not found or access denied"
            );
        }

        return project;
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to get project:", error);
        throw new APIError("bad_request:database", "Failed to get project");
    }
}

/**
 * Get project with its messages in a single query (optimized)
 * Uses LEFT JOIN with JSON aggregation to fetch both in one database round trip
 */
export async function getProjectWithMessagesAction(
    id: string,
    userData: User
): Promise<{ project: Project | null; messages: DBMessage[] }> {
    try {
        // Use LEFT JOIN with array aggregation to get project and messages in one query
        const result = await db
            .select({
                project: projects,
                messagesJson: sql<string>`COALESCE(
                    json_agg(
                        json_build_object(
                            'id', ${message.id},
                            'projectId', ${message.projectId},
                            'role', ${message.role},
                            'parts', ${message.parts},
                            'attachments', ${message.attachments},
                            'createdAt', ${message.createdAt},
                            'gitCommitSha', ${message.gitCommitSha},
                            'metadata', ${message.metadata}
                        )
                        ORDER BY ${message.createdAt} ASC
                    ) FILTER (WHERE ${message.id} IS NOT NULL),
                    '[]'::json
                )`.as('messages')
            })
            .from(projects)
            .leftJoin(message, eq(message.projectId, projects.id))
            .where(eq(projects.id, id))
            .groupBy(projects.id);

        if (!result || !result.length || !result?.[0]?.project) {
            return { project: null, messages: [] };
        }
        const project = result[0].project;

        await checkProjectAccess(project, userData?.id, userData?.role, "write")

        // Parse the JSON array of messages (PostgreSQL json_agg returns JSON, drizzle may parse it)
        const messagesJson = result[0].messagesJson;
        let messages: DBMessage[] = [];

        if (Array.isArray(messagesJson)) {
            messages = messagesJson;
        } else if (typeof messagesJson === 'string') {
            try {
                messages = JSON.parse(messagesJson);
            } catch {
                messages = [];
            }
        } else if (messagesJson && typeof messagesJson === 'object') {
            // Handle case where it's already parsed but not an array
            messages = [];
        }

        return {
            project,
            messages
        };
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to get project with messages:", error);
        throw new APIError("bad_request:database", "Failed to get project with messages");
    }
}

/**
 * Get all projects for a user
 */
export async function getProjectsByUserIdAction({
    userId,
    limit,
    startingAfter,
    endingBefore,
}: {
    userId: string;
    limit: number | null;
    startingAfter: string | null;
    endingBefore: string | null;
}): Promise<{ projects: Project[]; hasMore: boolean }> {
    try {
        const queryBuilder = (whereCondition?: SQL<any>) => {
            let query = db
                .select()
                .from(projects)
                .where(
                    whereCondition
                        ? and(whereCondition, eq(projects.userId, userId))
                        : eq(projects.userId, userId)
                )
                .orderBy(desc(projects.createdAt));

            if (limit) {
                const extendedLimit = limit + 1;
                return query.limit(extendedLimit);
            }
            return query;
        }

        let filteredProjects: Project[] = [];

        if (startingAfter) {
            const [selectedProject] = await db
                .select()
                .from(projects)
                .where(eq(projects.id, startingAfter))
                .limit(1);

            if (!selectedProject) {
                throw new APIError(
                    "not_found:project",
                    `Project with id ${startingAfter} not found`
                );
            }

            filteredProjects = await queryBuilder(gt(projects.createdAt, selectedProject.createdAt));
        } else if (endingBefore) {
            const [selectedProject] = await db
                .select()
                .from(projects)
                .where(eq(projects.id, endingBefore))
                .limit(1);

            if (!selectedProject) {
                throw new APIError(
                    "not_found:project",
                    `Project with id ${endingBefore} not found`
                );
            }

            filteredProjects = await queryBuilder(lt(projects.createdAt, selectedProject.createdAt));
        } else {
            filteredProjects = await queryBuilder();
        }

        const hasMore = limit ? filteredProjects.length > limit : false;
        const projectsToReturn = hasMore && limit ? filteredProjects.slice(0, limit) : filteredProjects;

        return {
            projects: projectsToReturn,
            hasMore,
        };
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to get projects:", error);
        throw new APIError("bad_request:database", "Failed to get projects");
    }
}

/**
 * Update a project
 */
export async function updateProjectAction(
    id: string,
    userId: string,
    data: Partial<typeof projects.$inferInsert>
): Promise<Project> {
    try {
        const [updatedProject] = await db
            .update(projects)
            .set({
                ...data,
                updatedAt: new Date(),
            })
            .where(and(eq(projects.id, id), eq(projects.userId, userId)))
            .returning();

        if (!updatedProject) {
            throw new APIError(
                "not_found:project",
                "Project not found or access denied"
            );
        }

        return updatedProject;
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to update project:", error);
        throw new APIError("bad_request:database", "Failed to update project");
    }
}

/**
 * Delete a project
 */
export async function deleteProjectAction(id: string, userId: string): Promise<void> {
    try {
        await db.delete(message).where(eq(message.projectId, id));
        await db.delete(stream).where(eq(stream.projectId, id));

        const result = await db
            .delete(projects)
            .where(eq(projects.id, id))
            .returning();

        if (!result.length) {
            throw new APIError(
                "not_found:project",
                "Project not found or access denied"
            );
        }
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to delete project:", error);
        throw new APIError("bad_request:database", "Failed to delete project");
    }
}

export async function deleteAllProjectsAction(userId: string, userProjects: Project[]): Promise<number> {
    try {
        const projectIds = userProjects.map(c => c.id);

        await db.delete(message).where(inArray(message.projectId, projectIds));
        await db.delete(stream).where(inArray(stream.projectId, projectIds));

        const deletedProjects = await db
            .delete(projects)
            .where(eq(projects.userId, userId))
            .returning();

        return deletedProjects.length;
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to delete all projects:", error);
        throw new APIError("bad_request:database", "Failed to delete all projects");
    }
}

export type AccessLevel = "read" | "write" | "admin";

export interface AccessCheckResult {
    hasAccess: boolean;
    project?: Project;
}

/**
 * Check if a user has access to a project based on visibility and ownership
 *
 * Access rules:
 * - Public projects: Anyone can READ, only owner/admin can WRITE
 * - Private projects: Only owner/admin can READ and WRITE
 * - Admin users: Full access to all projects
 */
export async function checkProjectAccess(
    project: Project,
    userId: string,
    userRole: "admin" | "user",
    requiredLevel: AccessLevel = "read"
): Promise<AccessCheckResult> {
    if (!project) {
        throw new APIError("not_found:project", "Project not found");
    }
    // Admin has full access to everything
    if (userRole === "admin") {
        return { hasAccess: true, project };
    }

    // Owner has full access to their projects
    const isOwner = project.userId === userId;
    if (isOwner) {
        return { hasAccess: true, project };
    }

    // Public projects: read-only access for non-owners
    if (project.visibility === "public") {
        if (requiredLevel === "read") {
            return { hasAccess: true, project };
        } else {
            // write/admin operations not allowed on public projects for non-owners
            throw new APIError("forbidden:project", "You don't have permission to modify this project");
        }
    }
    throw new APIError("forbidden:project", "You don't have permission to modify this project");
}
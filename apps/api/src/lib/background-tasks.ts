type Task = Promise<unknown>;

class BackgroundTaskManager {
    private tasks: Set<Task> = new Set();
    private isShuttingDown = false;

    /**
     * Register a background task that should complete even after response is sent
     */
    waitUntil(task: Task): void {
        if (this.isShuttingDown) {
            console.warn('Cannot add tasks during shutdown');
            return;
        }

        this.tasks.add(task);

        task
            .catch((error) => {
                console.error('Background task failed:', error);
            })
            .finally(() => {
                this.tasks.delete(task);
            });
    }

    /**
     * Wait for all pending tasks to complete (call on shutdown)
     */
    async drain(): Promise<void> {
        this.isShuttingDown = true;
        await Promise.allSettled(Array.from(this.tasks));
        this.isShuttingDown = false;
    }

    get pendingCount(): number {
        return this.tasks.size;
    }
}

// Singleton instance
export const backgroundTasks = new BackgroundTaskManager();

// Export waitUntil function compatible with resumable-stream
export function waitUntil(task: Task): void {
    console.log("waitUntil called, pending:", backgroundTasks.pendingCount);
    backgroundTasks.waitUntil(task);
}
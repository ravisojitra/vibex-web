import { Redis } from "ioredis";

const redisUrl = process.env.REDIS_URL;

let redis: Redis | null = null;

function getRedis(): Redis {
    if (!redis) {
        if (!redisUrl) {
            throw new Error("REDIS_URL is not set");
        }
        redis = new Redis(redisUrl, {
            maxRetriesPerRequest: 3,
        });
        redis.on("error", (err) => console.error("Redis error:", err));
    }
    return redis;
}

const getStreamKey = (streamId: string) => `stream:${streamId}`;
const getStatusKey = (streamId: string) => `stream-status:${streamId}`;
const STREAM_TTL = 30 * 60; // 30 minutes

export interface StreamManager {
    createStream(streamId: string, sourceStream: ReadableStream): ReadableStream;
    resumeStream(streamId: string): Promise<ReadableStream<Uint8Array> | null>;
    isStreamActive(streamId: string): Promise<boolean>;
}

/**
 * Convert any chunk type to string safely
 */
function chunkToString(chunk: unknown): string {
    if (typeof chunk === "string") {
        return chunk;
    }
    if (chunk instanceof Uint8Array) {
        return new TextDecoder().decode(chunk);
    }
    if (chunk instanceof ArrayBuffer) {
        return new TextDecoder().decode(new Uint8Array(chunk));
    }
    if (ArrayBuffer.isView(chunk)) {
        return new TextDecoder().decode(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
    }
    // Fallback: try to stringify
    try {
        return JSON.stringify(chunk);
    } catch {
        return String(chunk);
    }
}

/**
 * Convert any chunk to Uint8Array for output
 */
function toUint8Array(data: string): Uint8Array {
    return new TextEncoder().encode(data);
}

export function createStreamManager(): StreamManager {
    const redis = getRedis();

    // Buffer for batching writes to Redis
    const writeBuffers = new Map<string, { chunks: string[]; timer: NodeJS.Timeout | null }>();

    // Flush buffer to Redis (batched write)
    const flushToRedis = async (streamId: string) => {
        const buffer = writeBuffers.get(streamId);
        if (!buffer || buffer.chunks.length === 0) return;

        const chunks = buffer.chunks.splice(0); // Take all chunks
        const streamKey = getStreamKey(streamId);

        try {
            // Batch write all chunks in a pipeline
            const pipeline = redis.pipeline();
            for (const chunk of chunks) {
                pipeline.xadd(streamKey, "MAXLEN", "~", "10000", "*", "d", chunk);
            }
            pipeline.expire(streamKey, STREAM_TTL);
            await pipeline.exec();
        } catch (error) {
            console.error("Failed to flush to Redis:", error);
        }
    };

    // Add chunk to buffer (non-blocking)
    const bufferChunk = (streamId: string, chunk: string) => {
        let buffer = writeBuffers.get(streamId);
        if (!buffer) {
            buffer = { chunks: [], timer: null };
            writeBuffers.set(streamId, buffer);
        }

        buffer.chunks.push(chunk);

        // Flush every 100ms or every 50 chunks
        if (buffer.chunks.length >= 50) {
            if (buffer.timer) clearTimeout(buffer.timer);
            buffer.timer = null;
            flushToRedis(streamId); // Don't await - fire and forget
        } else if (!buffer.timer) {
            buffer.timer = setTimeout(() => {
                buffer!.timer = null;
                flushToRedis(streamId);
            }, 100);
        }
    };

    return {
        createStream(streamId: string, sourceStream: ReadableStream): ReadableStream {
            const streamKey = getStreamKey(streamId);
            const statusKey = getStatusKey(streamId);

            // Mark as active immediately
            redis.set(statusKey, "active", "EX", STREAM_TTL).catch(console.error);

            // Create a tee - one for client, one for Redis backup
            const [clientStream, backupStream] = sourceStream.tee();

            // Background task: Write backup stream to Redis (non-blocking)
            (async () => {
                const reader = backupStream.getReader();

                try {
                    while (true) {
                        const { done, value } = await reader.read();

                        if (done) {
                            // Final flush
                            await flushToRedis(streamId);
                            await redis.set(statusKey, "complete", "EX", STREAM_TTL);
                            writeBuffers.delete(streamId);
                            console.log(`Stream ${streamId} completed and saved to Redis`);
                            break;
                        }

                        if (value !== undefined && value !== null) {
                            // Convert chunk to string safely
                            const text = chunkToString(value);
                            bufferChunk(streamId, text);
                        }
                    }
                } catch (error) {
                    console.error("Backup stream error:", error);
                    await flushToRedis(streamId); // Try to save what we have
                    await redis.set(statusKey, "error", "EX", STREAM_TTL);
                    writeBuffers.delete(streamId);
                } finally {
                    reader.releaseLock();
                }
            })();

            // Return client stream directly - no Redis in the critical path!
            return clientStream;
        },

        async resumeStream(streamId: string): Promise<ReadableStream<Uint8Array> | null> {
            const streamKey = getStreamKey(streamId);
            const statusKey = getStatusKey(streamId);

            const status = await redis.get(statusKey);
            if (!status) {
                console.log(`Stream ${streamId} not found in Redis`);
                return null;
            }

            console.log(`Resuming stream ${streamId}, status: ${status}`);

            const isComplete = status === "complete";
            const isError = status === "error";

            return new ReadableStream<Uint8Array>({
                async start(controller) {
                    let isClosed = false;

                    const safeClose = () => {
                        if (!isClosed) {
                            isClosed = true;
                            try {
                                controller.close();
                            } catch (error) {
                                // Ignore - controller already closed
                            }
                        }
                    };

                    const safeEnqueue = (chunk: Uint8Array) => {
                        if (!isClosed) {
                            try {
                                controller.enqueue(chunk);
                            } catch (error) {
                                // Controller closed, mark as closed
                                isClosed = true;
                            }
                        }
                    };

                    try {
                        // Get all existing chunks
                        const chunks = await redis.xrange(streamKey, "-", "+");
                        console.log(`Found ${chunks?.length || 0} existing chunks for stream ${streamId}`);

                        if (chunks && chunks.length > 0) {
                            // Send all existing chunks immediately
                            for (const [, fields] of chunks) {
                                const dataIdx = fields.indexOf("d");
                                if (dataIdx !== -1) {
                                    safeEnqueue(toUint8Array(fields[dataIdx + 1] ?? ""));
                                }
                            }
                        }

                        if (isComplete || isError) {
                            console.log(`Stream ${streamId} already ${status}, closing`);
                            safeClose();
                            return;
                        }

                        // Poll for new chunks if stream is still active
                        let lastId = chunks?.length ? chunks[chunks.length - 1]?.[0] : "0";
                        let noDataCount = 0;
                        const maxNoDataCount = 300; // 300 * 200ms = 60 seconds max wait

                        const poll = async () => {
                            if (isClosed) return;

                            try {
                                const currentStatus = await redis.get(statusKey);

                                if (currentStatus === "complete" || currentStatus === "error" || !currentStatus) {
                                    // Get any remaining chunks
                                    const remaining = await redis.xrange(streamKey, `(${lastId}`, "+");
                                    if (remaining && remaining.length > 0) {
                                        console.log(`Found ${remaining.length} remaining chunks`);
                                        for (const [id, fields] of remaining) {
                                            const dataIdx = fields.indexOf("d");
                                            if (dataIdx !== -1) {
                                                safeEnqueue(toUint8Array(fields[dataIdx + 1] ?? ""));
                                            }
                                            lastId = id;
                                        }
                                    }
                                    console.log(`Stream ${streamId} finished with status: ${currentStatus}`);
                                    safeClose();
                                    return;
                                }

                                // Read new chunks with short block time
                                const newChunks = await redis.xread(
                                    "COUNT",
                                    100,
                                    "BLOCK",
                                    200, // 200ms block
                                    "STREAMS",
                                    streamKey,
                                    lastId
                                );

                                if (newChunks && newChunks[0] && newChunks[0][1].length > 0) {
                                    noDataCount = 0;
                                    for (const [id, fields] of newChunks[0][1]) {
                                        const dataIdx = fields.indexOf("d");
                                        if (dataIdx !== -1) {
                                            safeEnqueue(toUint8Array(fields[dataIdx + 1] ?? ""));
                                        }
                                        lastId = id;
                                    }
                                } else {
                                    noDataCount++;
                                }

                                // Continue polling
                                if (noDataCount < maxNoDataCount && !isClosed) {
                                    setImmediate(poll);
                                } else if (noDataCount >= maxNoDataCount) {
                                    console.log(`Stream ${streamId} timed out waiting for data`);
                                    safeClose();
                                }
                            } catch (error) {
                                console.error("Poll error:", error);
                                safeClose();
                            }
                        };

                        poll();
                    } catch (error) {
                        console.error("Resume stream error:", error);
                        safeClose();
                    }
                },
            });
        },

        async isStreamActive(streamId: string): Promise<boolean> {
            const status = await redis.get(getStatusKey(streamId));
            return status === "active";
        },
    };
}

// Singleton
let manager: StreamManager | null = null;

export function getStreamManager(): StreamManager | null {
    if (!redisUrl) return null;
    if (!manager) {
        manager = createStreamManager();
    }
    return manager;
}
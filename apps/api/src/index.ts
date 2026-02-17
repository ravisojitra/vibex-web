import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { auth } from './lib/auth';
import { errorHandler } from './middleware';
import router from './router';
import { githubWebhook } from './features/github/services/webhook';
import { backgroundTasks } from './lib/background-tasks';

const app = new Hono();

// Enable CORS for Next.js frontend
app.use('/*', cors({
  origin: 'http://localhost:3000',
  credentials: true,
}));

// Auth routes
app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.post("/github/webhook", githubWebhook);

// Mount protected routes
app.route('/', router);

// Global error handler using onError
app.onError((error, ctx) => errorHandler(error, ctx));

const shutdown = async (signal: string) => {
  await backgroundTasks.drain();
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

serve({
  fetch: app.fetch,
  port: 3001,
});

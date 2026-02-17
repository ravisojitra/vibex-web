# Contributing to VibeX

Thanks for your interest in contributing to VibeX! This guide will help you get started.

## Development Setup

1. Fork and clone the repository
2. Install dependencies with `bun install`
3. Copy the env files (see [README.md](README.md#environment-setup))
4. Run the database migrations
5. Start the dev server with `bun run dev`

## Making Changes

1. Create a new branch from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```
2. Make your changes
3. Run linting:
   ```bash
   bun run lint
   ```
4. Run type checking:
   ```bash
   bun run check-types
   ```
5. Commit your changes with a clear message
6. Push your branch and open a pull request

## Project Structure

- **apps/api** — Backend API. Uses Hono.js with feature-based folder structure under `src/features/`.
- **apps/web** — Frontend. Next.js 15 App Router with components in `components/` and pages in `app/`.
- **apps/docs** — Documentation site built with Fumadocs.
- **packages/** — Shared code (constants, types, styles, configs).

## Guidelines

- Use Bun as the runtime and package manager (not npm/yarn/node)
- Follow the existing code patterns and folder structure
- Keep PRs focused — one feature or fix per PR
- Add types for new code (this is a TypeScript project)
- Use environment variables for all secrets and configuration

## Reporting Issues

- Use GitHub Issues to report bugs or request features
- Include steps to reproduce for bug reports
- Check existing issues before creating a new one

## Code of Conduct

This project follows the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md). By participating, you agree to uphold this standard.

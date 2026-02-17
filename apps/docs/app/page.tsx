import Link from 'next/link';
import { ArrowRight, Zap, Layers, Terminal, Plug } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col">
      {/* Hero Section */}
      <section className="flex flex-col items-center justify-center px-6 py-24 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted px-4 py-1.5 text-sm text-muted-foreground">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
          </span>
          Open Source
        </div>
        <h1 className="mb-6 text-4xl font-bold tracking-tight text-primary sm:text-6xl">
          Build Apps with{' '}
          <span className="text-brand">AI-Powered</span> Coding
        </h1>
        <p className="mb-8 max-w-2xl text-lg text-muted-foreground">
          Vibe is an open-source platform that generates complete, production-ready
          Next.js and React Native applications from natural language prompts.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/docs"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Get Started
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/docs/self-hosting/docker"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-6 py-3 text-sm font-medium text-card-foreground transition-colors hover:bg-accent"
          >
            Self-Host Guide
          </Link>
        </div>
      </section>

      {/* Features Grid */}
      <section className="border-t border-border bg-muted/30 px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-12 text-center text-2xl font-bold text-primary sm:text-3xl">
            Why Vibe?
          </h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <FeatureCard
              icon={<Zap className="h-6 w-6" />}
              title="Multi-Agent System"
              description="Specialized agents for UI, backend, and search tasks work together seamlessly."
            />
            <FeatureCard
              icon={<Terminal className="h-6 w-6" />}
              title="45+ Built-in Tools"
              description="File operations, search, Supabase integration, and more out of the box."
            />
            <FeatureCard
              icon={<Plug className="h-6 w-6" />}
              title="8 Integrations"
              description="Connect Resend, Linear, Notion, OpenAI, and more with OAuth or API keys."
            />
            <FeatureCard
              icon={<Layers className="h-6 w-6" />}
              title="MCP Support"
              description="Extensible through Model Context Protocol for custom tool discovery."
            />
          </div>
        </div>
      </section>

      {/* Quick Links */}
      <section className="border-t border-border px-6 py-24">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-12 text-center text-2xl font-bold text-primary sm:text-3xl">
            Explore the Docs
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <QuickLink
              href="/docs/getting-started/quickstart"
              title="Quick Start"
              description="Get up and running in 5 minutes"
            />
            <QuickLink
              href="/docs/concepts/architecture"
              title="Architecture"
              description="Understand how Vibe works under the hood"
            />
            <QuickLink
              href="/docs/self-hosting/docker"
              title="Self-Hosting"
              description="Deploy Vibe on your own infrastructure"
            />
            <QuickLink
              href="/docs/contributing"
              title="Contributing"
              description="Help improve Vibe"
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="text-sm text-muted-foreground">
            Built with Fumadocs. Open source and available on{' '}
            <a
              href="https://github.com/vibex/vibe"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand hover:underline"
            >
              GitHub
            </a>
            .
          </p>
          <div className="flex items-center gap-4">
            <Link href="/docs" className="text-sm text-muted-foreground hover:text-foreground">
              Documentation
            </Link>
            <a
              href="https://github.com/vibex/vibe"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="mb-4 inline-flex rounded-lg bg-brand/10 p-2.5 text-brand">
        {icon}
      </div>
      <h3 className="mb-2 font-semibold text-card-foreground">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function QuickLink({
  href,
  title,
  description,
}: {
  href: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent"
    >
      <div>
        <h3 className="font-medium text-card-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-brand" />
    </Link>
  );
}

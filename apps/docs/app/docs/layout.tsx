import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import type { ReactNode } from 'react';
import { source } from '@/lib/source';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout
      tree={source.pageTree}
      nav={{
        title: (
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-foreground text-background font-bold text-sm">
              V
            </div>
            <span className="font-semibold tracking-tight">Vibe</span>
          </div>
        ),
        url: '/',
      }}
      sidebar={{
        defaultOpenLevel: 0,
        collapsible: false,
      }}
    >
      {children}
    </DocsLayout>
  );
}
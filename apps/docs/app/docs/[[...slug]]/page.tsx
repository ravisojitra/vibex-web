import { source } from '@/lib/source';
import {
  DocsBody,
  DocsPage,
} from 'fumadocs-ui/page';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/mdx-components';
import type { Metadata } from 'next';

interface PageProps {
  params: Promise<{ slug?: string[] }>;
}

interface MDXPageData {
  title: string;
  description?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: React.ComponentType<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  toc: any;
}

export default async function Page(props: PageProps) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const data = page.data as unknown as MDXPageData;
  const MDX = data.body;

  return (
    <DocsPage toc={data.toc}>
      <div className="space-y-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight">{data.title}</h1>
        {data.description && (
          <p className="text-lg text-muted-foreground leading-relaxed">
            {data.description}
          </p>
        )}
      </div>
      <DocsBody className="prose prose-zinc dark:prose-invert max-w-none">
        <MDX components={getMDXComponents()} />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const data = page.data as unknown as MDXPageData;

  return {
    title: data.title,
    description: data.description,
  };
}

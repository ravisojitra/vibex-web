// source.config.ts
import { defineConfig, defineDocs, metaSchema } from "fumadocs-mdx/config";
import rehypePrettyCode from "rehype-pretty-code";
var docs = defineDocs({
  dir: "content/docs",
  docs: {
    postprocess: {
      includeProcessedMarkdown: true
    }
  },
  meta: {
    schema: metaSchema
  }
});
var source_config_default = defineConfig({
  mdxOptions: {
    rehypePlugins: (plugins) => {
      plugins.shift();
      plugins.push([
        rehypePrettyCode,
        {
          theme: {
            dark: "github-dark",
            light: "github-light-default"
          }
        }
      ]);
      return plugins;
    }
  }
});
export {
  source_config_default as default,
  docs
};

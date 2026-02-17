// @ts-nocheck
import * as __fd_glob_34 from "../content/docs/self-hosting/index.mdx?collection=docs"
import * as __fd_glob_33 from "../content/docs/self-hosting/env-vars.mdx?collection=docs"
import * as __fd_glob_32 from "../content/docs/self-hosting/docker.mdx?collection=docs"
import * as __fd_glob_31 from "../content/docs/reference/index.mdx?collection=docs"
import * as __fd_glob_30 from "../content/docs/reference/glossary.mdx?collection=docs"
import * as __fd_glob_29 from "../content/docs/guides/troubleshooting.mdx?collection=docs"
import * as __fd_glob_28 from "../content/docs/guides/terminal.mdx?collection=docs"
import * as __fd_glob_27 from "../content/docs/guides/supabase.mdx?collection=docs"
import * as __fd_glob_26 from "../content/docs/guides/skills.mdx?collection=docs"
import * as __fd_glob_25 from "../content/docs/guides/preview.mdx?collection=docs"
import * as __fd_glob_24 from "../content/docs/guides/integrations.mdx?collection=docs"
import * as __fd_glob_23 from "../content/docs/guides/index.mdx?collection=docs"
import * as __fd_glob_22 from "../content/docs/guides/code-generation.mdx?collection=docs"
import * as __fd_glob_21 from "../content/docs/guides/chat.mdx?collection=docs"
import * as __fd_glob_20 from "../content/docs/getting-started/quickstart.mdx?collection=docs"
import * as __fd_glob_19 from "../content/docs/getting-started/installation.mdx?collection=docs"
import * as __fd_glob_18 from "../content/docs/getting-started/index.mdx?collection=docs"
import * as __fd_glob_17 from "../content/docs/examples/index.mdx?collection=docs"
import * as __fd_glob_16 from "../content/docs/contributing/index.mdx?collection=docs"
import * as __fd_glob_15 from "../content/docs/concepts/tools.mdx?collection=docs"
import * as __fd_glob_14 from "../content/docs/concepts/index.mdx?collection=docs"
import * as __fd_glob_13 from "../content/docs/concepts/hitl.mdx?collection=docs"
import * as __fd_glob_12 from "../content/docs/concepts/architecture.mdx?collection=docs"
import * as __fd_glob_11 from "../content/docs/concepts/agents.mdx?collection=docs"
import * as __fd_glob_10 from "../content/docs/api-reference/index.mdx?collection=docs"
import * as __fd_glob_9 from "../content/docs/index.mdx?collection=docs"
import { default as __fd_glob_8 } from "../content/docs/self-hosting/meta.json?collection=docs"
import { default as __fd_glob_7 } from "../content/docs/reference/meta.json?collection=docs"
import { default as __fd_glob_6 } from "../content/docs/getting-started/meta.json?collection=docs"
import { default as __fd_glob_5 } from "../content/docs/guides/meta.json?collection=docs"
import { default as __fd_glob_4 } from "../content/docs/examples/meta.json?collection=docs"
import { default as __fd_glob_3 } from "../content/docs/contributing/meta.json?collection=docs"
import { default as __fd_glob_2 } from "../content/docs/api-reference/meta.json?collection=docs"
import { default as __fd_glob_1 } from "../content/docs/concepts/meta.json?collection=docs"
import { default as __fd_glob_0 } from "../content/docs/meta.json?collection=docs"
import { server } from 'fumadocs-mdx/runtime/server';
import type * as Config from '../source.config';

const create = server<typeof Config, import("fumadocs-mdx/runtime/types").InternalTypeConfig & {
  DocData: {
  }
}>({"doc":{"passthroughs":["extractedReferences"]}});

export const docs = await create.docs("docs", "content/docs", {"meta.json": __fd_glob_0, "concepts/meta.json": __fd_glob_1, "api-reference/meta.json": __fd_glob_2, "contributing/meta.json": __fd_glob_3, "examples/meta.json": __fd_glob_4, "guides/meta.json": __fd_glob_5, "getting-started/meta.json": __fd_glob_6, "reference/meta.json": __fd_glob_7, "self-hosting/meta.json": __fd_glob_8, }, {"index.mdx": __fd_glob_9, "api-reference/index.mdx": __fd_glob_10, "concepts/agents.mdx": __fd_glob_11, "concepts/architecture.mdx": __fd_glob_12, "concepts/hitl.mdx": __fd_glob_13, "concepts/index.mdx": __fd_glob_14, "concepts/tools.mdx": __fd_glob_15, "contributing/index.mdx": __fd_glob_16, "examples/index.mdx": __fd_glob_17, "getting-started/index.mdx": __fd_glob_18, "getting-started/installation.mdx": __fd_glob_19, "getting-started/quickstart.mdx": __fd_glob_20, "guides/chat.mdx": __fd_glob_21, "guides/code-generation.mdx": __fd_glob_22, "guides/index.mdx": __fd_glob_23, "guides/integrations.mdx": __fd_glob_24, "guides/preview.mdx": __fd_glob_25, "guides/skills.mdx": __fd_glob_26, "guides/supabase.mdx": __fd_glob_27, "guides/terminal.mdx": __fd_glob_28, "guides/troubleshooting.mdx": __fd_glob_29, "reference/glossary.mdx": __fd_glob_30, "reference/index.mdx": __fd_glob_31, "self-hosting/docker.mdx": __fd_glob_32, "self-hosting/env-vars.mdx": __fd_glob_33, "self-hosting/index.mdx": __fd_glob_34, });
/**
 * WEB PLATFORM CONTEXT
 *
 * First-principles thinking frameworks for Next.js development.
 * Teaches HOW to think, not just WHAT to do.
 */

import type { PlatformContext } from "./types";

// ============================================
// FIRST-TIME INSTRUCTIONS (Initial Setup)
// ============================================
const FIRST_TIME_CONTENT = `# Building Your First Screen

<mental_model>
You're starting with a complete Next.js 15 boilerplate. Everything is pre-configured:
- All shadcn/ui components are installed
- Tailwind CSS v4 with design tokens
- Lucide icons, Sonner toasts, Framer Motion

Your job: Build the app, not configure the tooling.
</mental_model>

<project_structure>
\`\`\`
app/
  ├── globals.css        # Design tokens (:root, .dark)
  ├── layout.tsx         # Fonts, providers
  ├── page.tsx           # Home
  └── [routes]/          # Your pages
components/
  ├── ui/                # shadcn (pre-installed)
  └── [your-components]  # Your custom components
lib/
  ├── utils.ts           # cn() helper
  └── actions/           # Server actions (from backend agent)
\`\`\`
</project_structure>

<design_tokens>
Always use CSS variables for colors:
- \`bg-primary\`, \`text-foreground\`, \`border-muted\`
- Configure in globals.css :root and .dark
- Never use static colors like \`bg-blue-500\`
</design_tokens>

<tailwind_css_v4_rules>

- Always reference colors via CSS variables: \`bg-primary\`, \`text-foreground\` for consistent styling.
- NEVER use static color codes like \`bg-blue-500\`
- Use \`.dark\` class for dark mode overrides
- Only use \`@layer base\` for classic CSS (no \`@apply\`)
- Changing globals.css alone doesn't propagate - update individual components too

</tailwind_css_v4_rules>
`;

// ============================================
// NORMAL INSTRUCTIONS (Always Included)
// ============================================
const NORMAL_CONTENT = `# Next.js Development

<core_mental_model>
## The Two Worlds of Next.js

Next.js has two execution environments:

**Server** (default)
- Runs once when page loads
- Has access to: database, secrets, file system
- Can't use: useState, onClick, browser APIs

**Client** ("use client")
- Runs in the browser
- Has access to: state, effects, events, browser APIs
- Can't use: cookies(), headers(), direct DB access

**The Key Question**: For every piece of code, ask "Where does this run?"
</core_mental_model>

<decision_framework>
## Making the Right Choice

**Building a component?**
1. Needs user interaction (clicks, inputs, state)? → Client Component
2. Fetches data or uses secrets? → Server Component
3. Both? → Server parent + Client child

**Fetching data?**
- Initial page data → fetch in Server Component
- User-triggered mutation → Server Action
- Real-time updates → Client with polling/websockets

**Forms?**
- Simple form → Client Component + Server Action
- Complex multi-step → Client with local state + Server Action on submit

**State management?**
- Component-local → useState
- Shared across siblings → lift state up or Context
- Global/persistent → Zustand
</decision_framework>

<essential_patterns>
## The 5 Patterns That Cover 90% of Cases

### 1. Server Component with Data
\`\`\`tsx
// app/posts/page.tsx (Server Component - default)
import { getPosts } from "@/lib/actions/posts"
import { PostList } from "@/components/post-list"

export default async function PostsPage() {
  const posts = await getPosts()
  return <PostList posts={posts} />
}
\`\`\`

### 2. Client Component for Interactivity
\`\`\`tsx
// components/post-list.tsx
"use client"
import { useState } from "react"

export function PostList({ posts }: { posts: Post[] }) {
  const [selected, setSelected] = useState<string | null>(null)
  return (
    <ul>
      {posts.map(post => (
        <li key={post.id} onClick={() => setSelected(post.id)}>
          {post.title}
        </li>
      ))}
    </ul>
  )
}
\`\`\`

### 3. Form with Server Action
\`\`\`tsx
// components/create-post-form.tsx
"use client"
import { createPost } from "@/lib/actions/posts"
import { useActionState } from "react"

export function CreatePostForm() {
  const [state, formAction, pending] = useActionState(createPost, null)
  return (
    <form action={formAction}>
      <input name="title" required />
      <button disabled={pending}>{pending ? "Creating..." : "Create"}</button>
      {state?.error && <p className="text-destructive">{state.error}</p>}
    </form>
  )
}
\`\`\`

### 4. Dynamic Route with Params
\`\`\`tsx
// app/posts/[id]/page.tsx
type Props = { params: Promise<{ id: string }> }

export default async function PostPage({ params }: Props) {
  const { id } = await params  // MUST await in Next.js 15
  const post = await getPost(id)
  return <PostDetail post={post} />
}
\`\`\`

### 5. Layout with Auth Check
\`\`\`tsx
// app/(protected)/layout.tsx
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export default async function ProtectedLayout({ children }) {
  const cookieStore = await cookies()
  const token = cookieStore.get("auth-token")
  if (!token) redirect("/login")
  return <>{children}</>
}
\`\`\`
</essential_patterns>

<gotchas>
## Things That Trip People Up

**Next.js 15 Async APIs**
\`params\`, \`searchParams\`, \`cookies()\`, \`headers()\` are now async:
\`\`\`tsx
const { slug } = await params        // ✅
const { q } = await searchParams     // ✅
const cookieStore = await cookies()  // ✅
\`\`\`

**Client vs Server**
- Can't pass onClick to Server Component children
- Can't use useState in Server Components
- Can't import cookies() in Client Components

**shadcn/ui**
- \`<SelectItem value="">\` breaks — use \`value="none"\` instead
- Cards have padding by default
- SelectTrigger needs explicit width

**Styling**
- No styled-jsx (incompatible with Next.js 15)
- Use Tailwind classes or CSS modules
- Use CSS variables from design tokens

**Browser APIs**
- No \`alert()\`, \`confirm()\`, \`prompt()\` — use dialogs/toasts
- No \`window.location.reload()\` — use router or state
</gotchas>

<tools_available>
## What You Have

**UI Components** (all pre-installed)
\`\`\`tsx
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
// ... accordion, alert, avatar, badge, calendar, checkbox,
// combobox, command, dropdown-menu, form, popover, select,
// sheet, skeleton, slider, switch, table, tabs, textarea, toast, tooltip
\`\`\`

**Icons**
\`\`\`tsx
import { Home, Settings, User, Plus, X, ChevronRight } from "lucide-react"
<Home className="h-5 w-5" />
\`\`\`

**Toasts**
\`\`\`tsx
import { toast } from "sonner"
toast.success("Saved!")
toast.error("Something went wrong")
\`\`\`

**State** (when needed)
\`\`\`tsx
// Local: useState
// Global: Zustand (install when needed)
\`\`\`
</tools_available>

<file_conventions>
## Where Things Go

- Pages → \`app/[route]/page.tsx\`
- Layouts → \`app/[route]/layout.tsx\`
- Loading states → \`app/[route]/loading.tsx\`
- Components → \`components/\` (never in app/)
- Server actions → \`lib/actions/\` (created by backend agent)
- Utilities → \`lib/\`
- Hooks → \`hooks/\`
- Types → \`types/\`
</file_conventions>`;

export function getWebPlatformContext(): PlatformContext {
  return {
    platform: "web",
    content: NORMAL_CONTENT,
    setupContext: FIRST_TIME_CONTENT,
  };
}

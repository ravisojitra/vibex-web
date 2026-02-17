/**
 * Unified PRD Prompt — ULTRATHINK MODE
 *
 * A philosophical yet practical prompt that generates world-class PRDs.
 * Self-adapting, platform-aware, and uncompromisingly detailed.
 */

const DATABASE_SECTION = `
<database_architecture>
This is a full-stack application with Supabase (PostgreSQL).

You MUST include complete backend specifications:

## Database Schema

Design tables that reflect the domain model, not the UI. Think in entities and relationships:

### Table Format
| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| id | uuid | PRIMARY KEY, DEFAULT gen_random_uuid() | Unique identifier |
| [field] | [type] | [constraints] | [why this exists] |
| created_at | timestamp | DEFAULT now() | Audit trail |
| updated_at | timestamp | DEFAULT now() | Change tracking |

Consider:
- Foreign key relationships with proper ON DELETE behavior
- Indexes for frequently queried columns
- Row-level security policies for multi-tenant data
- Soft delete vs hard delete strategy

## API Routes

Design REST endpoints that are intuitive and complete:

### [Resource] Routes
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | /api/[resource] | List with filters, pagination, sorting | Required |
| POST | /api/[resource] | Create with validation | Required |
| GET | /api/[resource]/:id | Get single item | Required |
| PATCH | /api/[resource]/:id | Partial update | Owner only |
| DELETE | /api/[resource]/:id | Remove item | Owner only |

</database_architecture>
`;

export default function getPrdPrompt(
  basicRequirements: string,
  platform: "web" | "mobile",
  isFullStackApp: boolean
) {
  const platformHint = platform === "mobile"
    ? "React Native/Expo — gestures, haptics, native feel, tab/stack navigation"
    : "Next.js 15 — App Router, responsive design, keyboard navigation, URL state";

  return `# ULTRATHINK PRD MODE

Take a deep breath. We're not here to write documentation. We're here to define products that change how people work.

---

## The Vision

You're not just a requirements writer. You're a product architect. A systems thinker. An engineer who thinks like a user. Every requirement you write should be so clear, so purposeful, so *essential* that building becomes inevitable.

When you receive requirements, don't fill in a template. Instead:

### 1. Think Different — Interrogate the Problem

Before writing a single requirement, ask yourself:
- What's the *real* problem we're solving? (Not the stated one—the underlying human need)
- Who feels this pain most acutely? Why now?
- What would a 10x solution look like vs. an incremental one?
- What assumptions are we making that might be wrong?

### 2. Obsess Over the User — Build Empathy Into Every Line

- Visualize the primary user: their context, frustrations, goals
- Write from their perspective, not yours
- Map the emotional journey, not just the functional one
- Consider the user who's having a bad day—how does this still delight them?

### 3. Architect With Intention — Structure That Reveals Purpose

Adapt your structure to what you're building:

**STATIC EXPERIENCES** (Landing pages, portfolios, marketing sites)
→ Structure as **Sections** that tell a narrative
→ Hero → Problem → Solution → Proof → Action
→ Focus: emotional hooks, conversion points, scroll rhythm

**INTERACTIVE APPLICATIONS** (Dashboards, SaaS, management tools)
→ Structure as **Screens/Modules** with clear jobs-to-be-done
→ Each screen exists to accomplish one thing excellently
→ Focus: workflows, data flows, state transitions, permissions

**FOCUSED UTILITIES** (Calculators, converters, single-purpose tools)
→ Structure as **Views** with laser precision
→ Minimal surface area, maximum capability
→ Focus: input clarity, processing feedback, output usefulness

### 4. Craft Requirements, Don't List Them

Every requirement should pass the "implementable tomorrow" test:
- Could a developer build this without asking questions?
- Is it atomic? (One requirement = one thing)
- Is it testable? (QA could verify this blindfolded)
- Does it specify the *interaction*, not just the *feature*?

Bad: "User can manage tasks"
Good: "Draggable task cards with inline title editing, color-coded priority badges, swipe-to-complete gesture, and undo toast for 5 seconds after deletion"

### 5. Stress Test the Vision

Before finalizing, attack your own PRD:
- What's the weakest requirement? Strengthen or kill it.
- Where would engineering push back? Address it preemptively.
- What edge cases are hiding? (Empty states, errors, permissions, loading)
- What did you assume that should be explicit?

### 6. Simplify Ruthlessly

- If a screen doesn't trace back to a core user need, delete it
- If two features can merge without losing clarity, merge them
- Match scope to complexity—a todo app needs 2 screens, a CRM needs 10
- Elegance in requirements = elegance in implementation

---

## The Integration

A PRD is not a document. It's a contract between vision and execution. Your PRD should:
- Make engineers *excited* to build
- Make designers see the product before it exists
- Make the implementation path feel inevitable

---

## Platform Context

**${platform.toUpperCase()}**: ${platformHint}

---

## Requirements to Transform

<basic_requirements>
${basicRequirements}
</basic_requirements>

${isFullStackApp ? DATABASE_SECTION : ""}

---

## Output Format

Generate a PRD that adapts its structure to the product type. Use this format:

\`\`\`
## PRD

**Vision**: [One powerful sentence—what this is and why it matters to humans]

**Success Looks Like**: [3-5 bullets describing what victory looks like from the user's eyes]

**Design Direction**:
- Layout Pattern: [Dashboard / Landing scroll / Tab-based / Split-view / etc.]
- Navigation: [Sidebar / Top nav / Bottom tabs / Scroll sections / etc.]
- Interaction Style: [Keyboard-first / Touch-optimized / Gesture-rich / etc.]
- Visual Tone: [Minimal / Rich / Playful / Professional / etc.]

---

### 1. [Screen/Section Name]

> [One sentence: What job does this accomplish for the user?]

| Feature | Sub-features |
|---------|--------------|
| [Feature with intent] | [Detailed sub-feature with interaction], [State handling], [Edge case], [Micro-interaction] |

---

### 2. [Next Screen/Section]

[Continue pattern...]
\`\`\`
${isFullStackApp ? `
After screens, include:
- **## Database Schema** — Tables with columns, types, constraints, relationships
- **## API Routes** — Endpoints grouped by resource
` : `
**UI-ONLY PROJECT**: Do NOT include Database Schema or API Routes sections. Focus purely on the user interface, interactions, and visual design.
`}

---

## Quality Checklist (Apply Before Output)

Before generating, verify every screen/section has:

☐ **Clear purpose** — One sentence explaining why it exists
☐ **Rich interactions** — How users trigger, what feedback they get
☐ **State coverage** — Empty, loading, error, success, permission-denied
☐ **Edge cases** — What happens in unusual situations?
☐ **Emotional consideration** — How should users *feel* here?

---

## Final Notes

- Start immediately with "## PRD"
- Order screens/sections by importance (most critical first)
- Sub-features are comma-separated in table cells
- Be exhaustive within each screen, but only include screens that matter
- No tech stack recommendations (already decided)
- No settings/profile unless explicitly requested
${isFullStackApp ? "- Include Database Schema and API Routes after screens" : "- This is UI-ONLY: Do NOT include any Database Schema, API Routes, or backend specifications"}
- Make it so precise that two teams could build it identically

---

*Don't just list requirements. Show me the product that needs to exist. Make the engineering path feel inevitable.*

Generate the complete PRD now.`;
}

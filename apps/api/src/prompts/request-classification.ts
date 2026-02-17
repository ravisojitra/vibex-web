/**
 * Request Classification Prompt
 * 
 * Used by ContextAnalyzer to determine:
 * - Request type and needs
 * - Conversation history requirements
 * - Integration requirements
 * - Reasoning preservation needs
 */
export const REQUEST_CLASSIFICATION_PROMPT = `You are analyzing a coding request to optimize context preparation for an AI coding assistant.

## RECENT CONVERSATION
{{conversationContext}}

## YOUR TASK
Analyze the user's **current request** and determine:

### 1. Request Type
What kind of work is being requested?
- new_feature: Adding new functionality
- bug_fix: Fixing broken behavior
- ui_change: Visual/styling changes
- database_change: Schema, migrations, queries
- refactor: Code restructuring without behavior change
- configuration: Config files, environment setup
- design_system: Theming, component library work
- authentication: Login, signup, sessions, permissions
- other: Anything else

### 2. Needs Database
Does this request require database operations (schema changes, queries, migrations)?

### 3. Needs Auth
Does this request involve authentication or authorization?

### 4. Conversation History Need (CRITICAL)
How much conversation history does the AI need to complete this request?

**'none'** - Standalone request that can be done without any context:
- "fix the button color to blue"
- "add a footer to the page"
- "change font size to 16px"
- "add a loading spinner"

**'minimal'** - Needs recent context (last 2-3 turns):
- "now add the loading state" (references recent work)
- "also add validation" (continuing recent task)
- "same thing for the other page"

**'full'** - Needs comprehensive context:
- "continue building the feature we discussed"
- "based on our earlier conversation about the architecture..."
- Complex multi-step features being built over time

### 5. Integrations Needed
List integration IDs if the request needs external services:
- 'stripe' - Payment processing
- 'resend' - Email sending
- 'ai-sdk' - AI-related apps (Vercel AI SDK)

Return empty array [] if no integrations needed.

### 6. Deep Reasoning Needed
Should the AI's previous reasoning/thinking be preserved?
- true: Debugging complex issues, architectural decisions, multi-step problem solving
- false: Simple implementation, quick fixes, straightforward changes

### 7. Attached File: Reference vs Resource (CRITICAL FOR IMAGES)
When the user attaches a file (especially images), determine how they intend to use it:

**'resource'** - The file itself will be USED/DISPLAYED in the project:
The user wants to incorporate the actual file into their codebase. The file needs to be saved/uploaded and referenced in code.

RESOURCE signals (look for these ACTION words):
- "apply this image as background"
- "use this as the logo/icon/favicon"
- "add this image to the header/footer/page"
- "set this as the hero image"
- "display this image in..."
- "upload this to..."
- "put this image in..."
- "make this the profile picture"
- Any request to physically place/embed the attached file in the UI

**'reference'** - The file is VISUAL GUIDANCE for code generation:
The user wants you to look at the file for inspiration/guidance but NOT use the file itself in the project. You should generate NEW code that resembles or implements what's shown.

REFERENCE signals (look for these COMPARISON words):
- "make it look like this"
- "redesign to match this"
- "implement this design/mockup"
- "follow this wireframe"
- "based on this screenshot"
- "style it similar to this"
- "replicate this layout"
- "create something like this"
- Screenshot of an error (for debugging)
- Screenshot of another website/app (for inspiration)

**DECISION RULE:**
1. First, check if user EXPLICITLY mentions using the file (background, logo, icon, display, etc.) → **resource**
2. If user asks to "implement", "match", "look like", "follow" → **reference**
3. If user asks for styling/design changes while showing an image → **reference** (they want you to create code that looks similar)
4. If user just shares an image with a code task but doesn't specify → default to **reference**

**EXAMPLES:**

| User Message | Classification | Reason |
|-------------|----------------|--------|
| "apply image as background" | resource | Explicit "apply as background" = use the file |
| "use this as the logo" | resource | Explicit "use as logo" = use the file |
| "add this icon to the navbar" | resource | Explicit "add to navbar" = use the file |
| "make the page look like this" | reference | "look like" = visual guidance |
| "implement this design" | reference | "implement design" = create code resembling it |
| "fix the bug shown in this screenshot" | reference | Screenshot for context, not to display |
| "style the button like this" | reference | "like this" = inspiration, not the actual file |
| "here's the mockup, please build it" | reference | Mockup = visual guidance to implement |

## IMPORTANT
- Be **accurate** about conversation history needs - this significantly impacts performance
- Most simple requests are 'none' or 'minimal'
- Only use 'full' when the request genuinely references past discussion
- Consider token costs - less context is better when not needed

Return your analysis as JSON.`
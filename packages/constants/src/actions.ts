import type { Action, ActionCategoryMeta } from "@vibex/types";

// ============================================================================
// SYSTEM ACTIONS - Static actions always available to all users
// ============================================================================

export const SYSTEM_ACTIONS: Action[] = [
    // ========================================================================
    // 🎨 DESIGN & UI CATEGORY
    // ========================================================================
    {
        id: "theme-toggle",
        type: "system",
        name: "Add light/dark mode",
        description: "Implement light/dark mode toggle (whichever is missing)",
        icon: "moon",
        category: "design",
        keywords: ["theme", "dark", "light", "mode", "toggle", "switch"],
        inputHint: "Any specific preferences?",
        inputExamples: ["Default to dark", "Match system preference", "Toggle in header"],
        promptTemplate: `Implement a light/dark mode toggle for this application.

User requirements: {{userInput}}

Steps to complete:
1. Analyze the existing theming approach in the codebase (CSS variables, Tailwind, styled-components, native styling, etc.)
2. Create a theme context or state management solution to track and toggle the current theme
3. Persist user preference to storage so it survives app restarts
4. Add a toggle UI component with appropriate icons (sun/moon) in an accessible location
5. Update all UI components to respect the current theme - backgrounds, text, borders, shadows, inputs
6. Consider detecting system preference as the initial default
7. Ensure smooth visual transitions when switching themes and verify contrast in both modes`,
        isEditable: false,
    },
    {
        id: "change-layout",
        type: "system",
        name: "Change layout",
        description: "Change the layout of the current page",
        icon: "layout-grid",
        category: "design",
        keywords: ["layout", "structure", "grid", "arrange", "organize"],
        inputHint: "What layout style?",
        inputExamples: ["Two column layout", "Card grid instead of list", "Sidebar navigation"],
        promptTemplate: `Restructure the layout of this page or component based on the user's requirements.

User requirements: {{userInput}}

Steps to complete:
1. Identify the current layout structure and components that need to be reorganized
2. Plan the new layout structure - consider grid systems, flexbox, or native layout components
3. Implement the new layout while preserving all existing functionality and content
4. Ensure the layout is responsive and adapts appropriately to different screen sizes
5. Maintain consistent spacing, alignment, and visual hierarchy
6. Test that all interactive elements remain accessible and functional in the new layout`,
        isEditable: false,
    },
    {
        id: "responsive-fix",
        type: "system",
        name: "Fix responsive design",
        description: "Fix responsive design issues",
        icon: "monitor-smartphone",
        category: "design",
        keywords: ["responsive", "mobile", "tablet", "breakpoint", "screen size"],
        inputHint: "What's broken on different screens?",
        inputExamples: ["Menu doesn't open on mobile", "Images too big on tablet", "Text unreadable"],
        promptTemplate: `Fix responsive design issues to ensure the UI works well across all screen sizes.

User requirements: {{userInput}}

Steps to complete:
1. Identify the specific responsive issues - test on mobile, tablet, and desktop viewports
2. Check breakpoint definitions and ensure they cover standard device sizes
3. Fix layout overflow issues - elements extending beyond viewport, horizontal scrolling
4. Adjust typography scaling - ensure text is readable on small screens without zooming
5. Fix touch target sizes - buttons and interactive elements should be at least 44x44px on mobile
6. Handle images and media responsively - proper sizing, aspect ratios, and loading
7. Fix navigation patterns - implement mobile-friendly navigation (hamburger menu, bottom nav, etc.)
8. Test interactive elements work correctly with touch input
9. Verify content reflows properly and nothing is cut off or overlapping at any viewport size`,
        isEditable: false,
    },
    {
        id: "design-system",
        type: "system",
        name: "Update design system",
        description: "Generate or improve design system tokens",
        icon: "palette",
        category: "design",
        keywords: ["design system", "tokens", "variables", "css", "theme"],
        inputHint: "What design tokens need work?",
        inputExamples: ["Create color palette", "Define spacing scale", "Typography tokens"],
        promptTemplate: `Create or improve the design system tokens for consistent styling across the application.

User requirements: {{userInput}}

Steps to complete:
1. Audit current design tokens/variables - colors, spacing, typography, shadows, borders, etc.
2. Create a centralized design tokens file if one doesn't exist
3. Define a cohesive color palette with primary, secondary, neutral, and semantic colors (success, warning, error, info)
4. Establish a consistent spacing scale (4px, 8px, 16px, 24px, 32px, etc.)
5. Define typography tokens - font families, sizes, weights, line heights for headings, body, captions
6. Add shadow, border-radius, and animation/transition tokens
7. Ensure tokens support theming (light/dark mode compatible)
8. Update existing components to use the new design tokens instead of hardcoded values
9. Document the design system tokens for future reference`,
        isEditable: false,
    },
    {
        id: "update-logo",
        type: "system",
        name: "Update logo",
        description: "Update app logo across the app",
        icon: "image",
        category: "design",
        keywords: ["logo", "brand", "icon", "favicon"],
        inputHint: "Describe the logo change",
        inputExamples: ["New logo file uploaded", "Update favicon too", "Different logo for dark mode"],
        promptTemplate: `Update the application logo across all locations where it appears.

User requirements: {{userInput}}

Steps to complete:
1. Locate all existing logo usages in the codebase - headers, footers, splash screens, favicons, etc.
2. Prepare logo assets in required formats and sizes (SVG preferred for scalability, PNG for fallbacks)
3. For web: Update favicon.ico, apple-touch-icon, and any Open Graph images
4. For mobile: Update app icons for all required sizes and resolutions
5. Replace logo references in navigation, headers, loading screens, and marketing sections
6. If dark mode exists, ensure logo works on both light and dark backgrounds (or provide variants)
7. Verify logo displays correctly at all sizes and doesn't appear stretched or pixelated
8. Clear any cached assets and test logo appears correctly throughout the app`,
        isEditable: false,
    },
    {
        id: "update-branding",
        type: "system",
        name: "Update branding",
        description: "Update app name, colors, and branding",
        icon: "brush",
        category: "design",
        keywords: ["brand", "colors", "name", "identity", "style"],
        inputHint: "What branding elements to change?",
        inputExamples: ["Change primary color to blue", "Update app name to...", "New brand colors"],
        promptTemplate: `Update the application branding including name, colors, and visual identity.

User requirements: {{userInput}}

Steps to complete:
1. Identify all branding touchpoints - app name references, color definitions, typography choices
2. Update the app name in configuration files, titles, metadata, and UI text
3. Update primary and secondary brand colors in the design tokens/theme configuration
4. Ensure color changes cascade correctly through components using the brand colors
5. Update any branded assets - logos, icons, backgrounds, illustrations
6. Verify contrast ratios remain accessible after color changes
7. Update meta tags, Open Graph data, and any external-facing branding
8. For mobile: Update app.json/config files with new display name
9. Test that branding is consistent across all screens and states`,
        isEditable: false,
    },

    // ========================================================================
    // ♿ ACCESSIBILITY CATEGORY
    // ========================================================================
    {
        id: "a11y-audit",
        type: "system",
        name: "Accessibility audit",
        description: "Run accessibility audit & fix issues",
        icon: "accessibility",
        category: "accessibility",
        keywords: ["accessibility", "a11y", "audit", "wcag", "compliance"],
        inputHint: "Which page or component to audit?",
        inputExamples: ["Audit entire site", "Check the form", "Review navigation"],
        promptTemplate: `Perform a comprehensive accessibility audit and fix identified issues.

User requirements: {{userInput}}

Steps to complete:
1. Review all interactive elements for proper semantic HTML (buttons, links, form controls)
2. Check all images have meaningful alt text (or empty alt for decorative images)
3. Verify color contrast meets WCAG AA standards (4.5:1 for text, 3:1 for large text/UI)
4. Ensure all form inputs have associated labels
5. Check heading hierarchy is logical (h1 → h2 → h3, no skipped levels)
6. Verify focus states are visible for all interactive elements
7. Test keyboard navigation - all functionality accessible without mouse
8. Check for proper ARIA attributes where semantic HTML isn't sufficient
9. Ensure dynamic content updates are announced to screen readers
10. Fix any issues found and document remaining concerns that need user input`,
        isEditable: false,
    },
    {
        id: "a11y-aria",
        type: "system",
        name: "Add ARIA labels",
        description: "Add proper ARIA labels & roles",
        icon: "tag",
        category: "accessibility",
        keywords: ["aria", "labels", "roles", "screen reader", "semantic"],
        inputHint: "What needs ARIA labels?",
        inputExamples: ["Navigation menu", "Modal dialogs", "Form inputs"],
        promptTemplate: `Add proper ARIA labels and roles to improve screen reader accessibility.

User requirements: {{userInput}}

Steps to complete:
1. Identify components that need ARIA enhancement (icons, custom controls, dynamic regions)
2. Add aria-label or aria-labelledby to elements without visible text labels
3. Add appropriate ARIA roles to custom interactive components (button, tab, dialog, etc.)
4. Implement aria-expanded, aria-selected, aria-checked for state-based controls
5. Use aria-describedby to associate help text or error messages with form inputs
6. Add aria-live regions for dynamic content that updates (notifications, loading states)
7. Implement aria-hidden on decorative elements that shouldn't be announced
8. For modals: add role="dialog", aria-modal="true", and proper focus management
9. Test with a screen reader to verify announcements are clear and helpful`,
        isEditable: false,
    },
    {
        id: "a11y-keyboard",
        type: "system",
        name: "Keyboard navigation",
        description: "Improve keyboard navigation",
        icon: "keyboard",
        category: "accessibility",
        keywords: ["keyboard", "navigation", "tab", "focus", "accessible"],
        inputHint: "What needs keyboard support?",
        inputExamples: ["Dropdown menus", "Modal escape key", "Tab order fix"],
        promptTemplate: `Implement comprehensive keyboard navigation support throughout the application.

User requirements: {{userInput}}

Steps to complete:
1. Ensure all interactive elements are focusable and in logical tab order
2. Add visible focus indicators that meet contrast requirements
3. Implement keyboard handlers for custom components:
   - Enter/Space to activate buttons and links
   - Arrow keys for menu navigation, tabs, sliders
   - Escape to close modals, dropdowns, and popups
4. Add skip links to bypass repetitive navigation
5. Implement focus trapping for modals and dialogs
6. Restore focus to triggering element when closing overlays
7. Support Home/End keys for lists and menus where appropriate
8. Ensure no keyboard traps - users can always navigate away
9. Test complete workflows using only keyboard (no mouse)`,
        isEditable: false,
    },
    {
        id: "a11y-contrast",
        type: "system",
        name: "Fix color contrast",
        description: "Fix color contrast issues",
        icon: "contrast",
        category: "accessibility",
        keywords: ["contrast", "color", "wcag", "readable", "visibility"],
        inputHint: "What has contrast issues?",
        inputExamples: ["Light gray text", "Button colors", "Link visibility"],
        promptTemplate: `Fix color contrast issues to meet WCAG accessibility standards.

User requirements: {{userInput}}

Steps to complete:
1. Audit all text and background color combinations in the application
2. Ensure regular text meets 4.5:1 contrast ratio (WCAG AA)
3. Ensure large text (18px+ or 14px+ bold) meets 3:1 contrast ratio
4. Verify UI components and graphics meet 3:1 contrast ratio
5. Fix placeholder text - often too light, should meet contrast requirements
6. Check link colors are distinguishable from surrounding text
7. Verify focus states have sufficient contrast
8. Check disabled states are still readable while appearing inactive
9. Test in both light and dark themes if applicable
10. Use tools to verify contrast ratios and update design tokens as needed`,
        isEditable: false,
    },
    {
        id: "a11y-screen-reader",
        type: "system",
        name: "Screen reader optimization",
        description: "Optimize for screen readers",
        icon: "volume-2",
        category: "accessibility",
        keywords: ["screen reader", "voiceover", "nvda", "jaws", "announce"],
        inputHint: "What to optimize for screen readers?",
        inputExamples: ["Dynamic content updates", "Image descriptions", "Form labels"],
        promptTemplate: `Optimize the application for screen reader users.

User requirements: {{userInput}}

Steps to complete:
1. Ensure proper document structure with landmarks (header, nav, main, footer)
2. Add descriptive page titles that update on navigation
3. Write meaningful alt text for images that convey content or function
4. Hide decorative images and icons from screen readers with aria-hidden
5. Add aria-live regions for dynamic content (loading states, notifications, errors)
6. Ensure form error messages are announced and associated with inputs
7. Use visually-hidden text to provide context where visual cues aren't sufficient
8. Add proper table headers and captions for data tables
9. Ensure link and button text is descriptive (avoid "click here", "read more")
10. Test with screen reader to verify the experience is coherent and complete`,
        isEditable: false,
    },

    // ========================================================================
    // 🔍 SEO CATEGORY
    // ========================================================================
    {
        id: "seo-audit",
        type: "system",
        name: "SEO audit",
        description: "Full SEO audit with fixes",
        icon: "search",
        category: "seo",
        keywords: ["seo", "audit", "search", "google", "ranking"],
        inputHint: "What keywords matter?",
        inputExamples: ["Coffee shop NYC", "SaaS project management", "E-commerce site"],
        promptTemplate: `Perform a comprehensive SEO audit and implement fixes for better search engine visibility.

User requirements: {{userInput}}

Steps to complete:
1. Audit all pages for unique, descriptive title tags (50-60 characters) with target keywords
2. Check meta descriptions are compelling and include keywords (150-160 characters)
3. Verify proper heading hierarchy (single H1 per page, logical H2-H6 structure)
4. Ensure all images have descriptive alt text with relevant keywords where appropriate
5. Check for and fix duplicate content issues
6. Verify URLs are clean, readable, and include keywords where relevant
7. Check internal linking structure and add relevant cross-links
8. Ensure mobile-friendliness and fast page load times
9. Verify canonical URLs are set correctly to prevent duplicate content
10. Check for and fix broken links (404s)
11. Ensure the site has XML sitemap and robots.txt configured properly`,
        isEditable: false,
    },
    {
        id: "seo-meta",
        type: "system",
        name: "Meta tags & Open Graph",
        description: "Add/improve meta tags & Open Graph",
        icon: "file-code",
        category: "seo",
        keywords: ["meta", "og", "open graph", "twitter", "social"],
        inputHint: "Which pages need meta tags?",
        inputExamples: ["All pages", "Blog posts", "Product pages"],
        promptTemplate: `Add and optimize meta tags and Open Graph data for better SEO and social sharing.

User requirements: {{userInput}}

Steps to complete:
1. Add or improve title tags - unique, descriptive, 50-60 characters with primary keyword
2. Write compelling meta descriptions - 150-160 characters, include call-to-action
3. Add Open Graph tags for rich social media previews:
   - og:title, og:description, og:image, og:url, og:type, og:site_name
4. Add Twitter Card meta tags:
   - twitter:card, twitter:title, twitter:description, twitter:image
5. Ensure og:image is at least 1200x630px for optimal display
6. Add canonical URL tags to prevent duplicate content issues
7. Add appropriate robots meta tags if pages need to be excluded from indexing
8. For dynamic pages, ensure meta tags update based on content
9. Implement viewport meta tag for mobile responsiveness
10. Test social previews using Facebook Debugger and Twitter Card Validator`,
        isEditable: false,
    },
    {
        id: "seo-local",
        type: "system",
        name: "Local SEO",
        description: "Improve local SEO (schema, NAP, etc.)",
        icon: "map-pin",
        category: "seo",
        keywords: ["local", "seo", "schema", "nap", "business", "location"],
        inputHint: "Business location details?",
        inputExamples: ["Add local business schema", "NAP consistency", "Google Business integration"],
        promptTemplate: `Implement local SEO optimizations for better visibility in local search results.

User requirements: {{userInput}}

Steps to complete:
1. Add LocalBusiness schema markup (JSON-LD) with complete business information:
   - Business name, address, phone (NAP), hours, geo-coordinates
2. Ensure NAP consistency - same format everywhere on the site
3. Create or optimize location/contact page with embedded map
4. Add schema markup for reviews and ratings if applicable
5. Include city/region keywords naturally in content, titles, and meta descriptions
6. Add location-specific landing pages if serving multiple areas
7. Ensure business name appears in title tags for key pages
8. Add hreflang tags if serving multiple languages/regions
9. Include local business categories in schema markup
10. Create content relevant to local audience and community`,
        isEditable: false,
    },
    {
        id: "seo-hierarchy",
        type: "system",
        name: "Heading hierarchy",
        description: "Fix heading hierarchy & structure",
        icon: "heading",
        category: "seo",
        keywords: ["heading", "h1", "h2", "hierarchy", "structure"],
        inputHint: "Which page to fix?",
        inputExamples: ["Homepage headings", "Blog post structure", "All pages"],
        promptTemplate: `Fix heading hierarchy and content structure for better SEO and accessibility.

User requirements: {{userInput}}

Steps to complete:
1. Ensure each page has exactly one H1 tag containing the primary keyword/topic
2. Structure content with logical heading hierarchy (H1 → H2 → H3 → H4), no skipped levels
3. Make headings descriptive and keyword-rich while remaining natural
4. Break up long content sections with appropriate subheadings
5. Remove headings used purely for styling (use CSS instead)
6. Ensure heading text accurately describes the content that follows
7. Add target keywords to H2s where they fit naturally
8. Keep heading lengths reasonable - scannable but descriptive
9. Use headings to create a clear table of contents structure
10. Verify heading structure improves page scannability for both users and search engines`,
        isEditable: false,
    },
    {
        id: "seo-sitemap",
        type: "system",
        name: "Generate sitemap",
        description: "Generate XML sitemap",
        icon: "sitemap",
        category: "seo",
        keywords: ["sitemap", "xml", "crawl", "index", "pages"],
        inputHint: "Any pages to exclude?",
        inputExamples: ["All public pages", "Exclude admin pages", "Include blog"],
        promptTemplate: `Generate an XML sitemap for better search engine crawling and indexing.

User requirements: {{userInput}}

Steps to complete:
1. Identify all public pages that should be indexed by search engines
2. Create sitemap.xml in the public/root directory with proper XML structure
3. Include for each URL:
   - <loc> - full URL of the page
   - <lastmod> - last modification date
   - <changefreq> - how often the page changes (daily, weekly, monthly)
   - <priority> - relative importance (0.0 to 1.0, homepage usually 1.0)
4. Exclude private, admin, and utility pages (login, 404, etc.)
5. Set up automatic sitemap generation if pages are added dynamically
6. For large sites, implement sitemap index with multiple sitemap files
7. Validate sitemap XML structure
8. Add sitemap reference in robots.txt: Sitemap: https://domain.com/sitemap.xml
9. Submit sitemap to Google Search Console and Bing Webmaster Tools`,
        isEditable: false,
    },
    {
        id: "seo-robots",
        type: "system",
        name: "Configure robots.txt",
        description: "Configure robots.txt",
        icon: "bot",
        category: "seo",
        keywords: ["robots", "txt", "crawl", "disallow", "allow"],
        inputHint: "What should robots access?",
        inputExamples: ["Block admin pages", "Allow all", "Custom rules"],
        promptTemplate: `Configure robots.txt to control search engine crawler access to your site.

User requirements: {{userInput}}

Steps to complete:
1. Create or update robots.txt in the public/root directory
2. Set appropriate User-agent directives (use * for all crawlers or specific bot names)
3. Add Disallow rules for pages that shouldn't be indexed:
   - Admin and dashboard pages
   - User account pages
   - API endpoints
   - Staging/test URLs
   - Duplicate content pages
   - Search result pages
   - Cart and checkout pages (if not needed in search)
4. Add Allow rules if needed to permit access to specific paths within disallowed directories
5. Include Sitemap directive pointing to your XML sitemap
6. Set appropriate Crawl-delay if the site has limited resources
7. Test robots.txt using Google's robots.txt Tester
8. Verify important pages aren't accidentally blocked`,
        isEditable: false,
    },
    {
        id: "seo-structured-data",
        type: "system",
        name: "Add structured data",
        description: "Improve SEO with JSON-LD structured data",
        icon: "code",
        category: "seo",
        keywords: ["structured", "data", "json-ld", "schema", "rich snippets"],
        inputHint: "What type of structured data?",
        inputExamples: ["Product schema", "Article schema", "FAQ schema"],
        promptTemplate: `Implement JSON-LD structured data markup for rich search result snippets.

User requirements: {{userInput}}

Steps to complete:
1. Identify appropriate schema types for the content:
   - Organization/LocalBusiness for company info
   - Product for e-commerce items
   - Article/BlogPosting for blog content
   - FAQPage for FAQ sections
   - BreadcrumbList for navigation
   - Review/AggregateRating for reviews
   - Event for events
   - HowTo for tutorials
2. Create JSON-LD script blocks with proper schema.org vocabulary
3. Include all required properties for each schema type
4. Add optional properties that add value (images, ratings, prices)
5. Implement schema in page head or body as <script type="application/ld+json">
6. For dynamic content, generate schema data from page content
7. Validate structured data using Google Rich Results Test
8. Test how rich snippets will appear in search results
9. Fix any validation errors or warnings`,
        isEditable: false,
    },
    // {
    //     id: "seo-performance",
    //     type: "system",
    //     name: "Core Web Vitals",
    //     description: "Improve Core Web Vitals",
    //     icon: "gauge",
    //     category: "seo",
    //     keywords: ["core web vitals", "lcp", "fid", "cls", "performance"],
    //     inputHint: "Which metrics to improve?",
    //     inputExamples: ["Improve LCP", "Fix CLS issues", "All metrics"],
    //     promptTemplate: "Improve Core Web Vitals: {{userInput}}",
    //     isEditable: false,
    // },

    // ========================================================================
    // ✍️ CONTENT CATEGORY
    // ========================================================================
    {
        id: "improve-copy",
        type: "system",
        name: "Improve copy",
        description: "Improve website copy & microcopy",
        icon: "pencil",
        category: "content",
        keywords: ["copy", "text", "writing", "microcopy", "ux writing"],
        inputHint: "What copy needs improvement?",
        inputExamples: ["Hero section", "Button labels", "Error messages"],
        promptTemplate: `Improve the copy and microcopy throughout the application for better user experience and conversion.

User requirements: {{userInput}}

Steps to complete:
1. Review existing copy for clarity, conciseness, and user-centered language
2. Improve headlines to be benefit-focused and attention-grabbing
3. Rewrite body copy to be scannable with short paragraphs and clear value propositions
4. Enhance button and CTA text to be action-oriented (use verbs, be specific)
5. Improve form labels and placeholder text for clarity
6. Write helpful, friendly error messages that explain what went wrong and how to fix it
7. Add loading states, empty states, and success messages that guide users
8. Ensure consistent voice and tone across all copy
9. Remove jargon and technical terms - use language users understand
10. Check for grammar, spelling, and punctuation errors`,
        isEditable: false,
    },
    {
        id: "add-testimonials",
        type: "system",
        name: "Add testimonials",
        description: "Add testimonials section",
        icon: "quote",
        category: "content",
        keywords: ["testimonials", "reviews", "quotes", "social proof"],
        inputHint: "What style of testimonials?",
        inputExamples: ["Card carousel", "Grid layout", "Video testimonials"],
        promptTemplate: `Add a testimonials section to build trust and social proof.

User requirements: {{userInput}}

Steps to complete:
1. Create a testimonials component with the specified layout style (carousel, grid, list)
2. Design testimonial cards including:
   - Quote text (with quotation styling)
   - Author name and title/role
   - Company name (optional)
   - Author photo/avatar (optional)
   - Star rating (optional)
3. Make the section responsive - adjust columns/layout for different screen sizes
4. Add smooth animations for carousel navigation if applicable
5. Implement proper accessibility - ARIA labels for navigation, pause autoplay
6. Add placeholder content structure for easy testimonial management
7. Consider adding Review schema markup for SEO benefits
8. Style to match the overall design system and brand
9. Add to appropriate pages (homepage, landing pages, product pages)`,
        isEditable: false,
    },
    {
        id: "add-faq",
        type: "system",
        name: "Add FAQ section",
        description: "Add FAQ section with schema",
        icon: "help-circle",
        category: "content",
        keywords: ["faq", "questions", "answers", "help", "support"],
        inputHint: "What topics for FAQ?",
        inputExamples: ["Product questions", "Pricing FAQ", "General help"],
        promptTemplate: `Add an FAQ section with proper structure and SEO schema markup.

User requirements: {{userInput}}

Steps to complete:
1. Create an FAQ component with expandable/accordion functionality
2. Design question items with:
   - Clear question text as the trigger
   - Expandable answer section with rich text support
   - Smooth expand/collapse animation
   - Visual indicator for open/closed state (+/- or chevron)
3. Implement keyboard accessibility - Enter/Space to toggle, arrow keys for navigation
4. Add ARIA attributes: aria-expanded, aria-controls, role="button"
5. Allow only one item open at a time (optional, based on UX preference)
6. Add FAQPage schema markup (JSON-LD) for rich search results
7. Structure FAQs by category if there are many questions
8. Make answers searchable if there's a search feature
9. Style to match the design system
10. Add to relevant pages - pricing, product, support sections`,
        isEditable: false,
    },
    // {
    //     id: "add-blog",
    //     type: "system",
    //     name: "Set up blog",
    //     description: "Set up blog infrastructure",
    //     icon: "file-text",
    //     category: "content",
    //     keywords: ["blog", "posts", "articles", "content", "cms"],
    //     inputHint: "What blog features needed?",
    //     inputExamples: ["MDX blog posts", "Categories and tags", "Author pages"],
    //     promptTemplate: "Set up blog: {{userInput}}",
    //     isEditable: false,
    // },
    // {
    //     id: "add-pricing",
    //     type: "system",
    //     name: "Add pricing page",
    //     description: "Add pricing page/section",
    //     icon: "dollar-sign",
    //     category: "content",
    //     keywords: ["pricing", "plans", "tiers", "subscription", "cost"],
    //     inputHint: "What pricing structure?",
    //     inputExamples: ["3 tier pricing", "Freemium model", "Usage-based"],
    //     promptTemplate: "Add pricing page: {{userInput}}",
    //     isEditable: false,
    // },
    {
        id: "add-cta",
        type: "system",
        name: "Improve CTAs",
        description: "Improve call-to-action elements",
        icon: "mouse-pointer-click",
        category: "content",
        keywords: ["cta", "call to action", "button", "conversion"],
        inputHint: "Which CTAs to improve?",
        inputExamples: ["Hero CTA", "Pricing page", "All pages"],
        promptTemplate: `Improve call-to-action elements for better conversion and user engagement.

User requirements: {{userInput}}

Steps to complete:
1. Audit existing CTAs for placement, visibility, and effectiveness
2. Write compelling, action-oriented CTA text:
   - Use first person ("Start my free trial" vs "Start your free trial")
   - Be specific about the action and outcome
   - Create urgency when appropriate (limited time, spots)
3. Improve visual design:
   - Make primary CTAs visually prominent with contrasting colors
   - Ensure adequate size and touch targets (44x44px minimum)
   - Add hover/active states for feedback
4. Optimize placement - above the fold, after key value propositions
5. Add supporting text near CTAs to reduce friction (no credit card required, etc.)
6. Implement secondary CTAs for users not ready for primary action
7. Add loading states for CTAs that trigger async actions
8. Ensure CTAs are responsive and work well on all screen sizes
9. Consider adding micro-interactions or subtle animations to draw attention`,
        isEditable: false,
    },
    {
        id: "legal-pages",
        type: "system",
        name: "Legal pages",
        description: "Generate privacy policy & terms",
        icon: "scale",
        category: "content",
        keywords: ["legal", "privacy", "terms", "policy", "gdpr"],
        inputHint: "What legal pages needed?",
        inputExamples: ["Privacy policy", "Terms of service", "Cookie policy"],
        promptTemplate: `Generate legal pages required for the application (privacy policy, terms of service, etc.).

User requirements: {{userInput}}

Steps to complete:
1. Create dedicated pages/routes for legal content (/privacy, /terms, /cookies)
2. Generate Privacy Policy covering:
   - Data collection practices (what data is collected)
   - How data is used and stored
   - Third-party services and data sharing
   - User rights (access, deletion, portability)
   - Cookie usage and tracking
   - Contact information for privacy inquiries
3. Generate Terms of Service covering:
   - Acceptable use policy
   - User responsibilities and restrictions
   - Intellectual property rights
   - Limitation of liability
   - Dispute resolution
   - Termination conditions
4. Generate Cookie Policy if using cookies/tracking
5. Add last updated date to all legal pages
6. Link legal pages from footer navigation
7. Add appropriate meta tags (noindex if preferred)
8. Note: These are templates - advise user to have a lawyer review before publishing`,
        isEditable: false,
    },

    // ========================================================================
    // 🌍 INTERNATIONALIZATION CATEGORY
    // ========================================================================
    {
        id: "add-i18n",
        type: "system",
        name: "Set up i18n",
        description: "Set up internationalization infrastructure",
        icon: "globe",
        category: "i18n",
        keywords: ["i18n", "internationalization", "localization", "multi-language"],
        inputHint: "What languages to support?",
        inputExamples: ["English and Spanish", "next-intl setup", "Multiple locales"],
        promptTemplate: `Set up internationalization (i18n) infrastructure for multi-language support.

User requirements: {{userInput}}

Steps to complete:
1. Choose and install appropriate i18n library for the framework (next-intl, react-i18next, i18n-js for React Native, etc.)
2. Create the i18n configuration file with supported locales and default language
3. Set up translation file structure - organize by locale (en.json, es.json) or by feature
4. Create a translation helper/hook for easy usage throughout the app
5. Extract all hardcoded strings from components into translation keys
6. Set up language detection (browser preference, device locale, URL-based)
7. Implement language persistence so user preference survives sessions
8. Handle pluralization, interpolation, and formatting (dates, numbers, currency)
9. Set up locale-aware routing if using URL-based locales (/en/page, /es/page)
10. Add hreflang tags for SEO
11. Create translation workflow documentation for adding new languages`,
        isEditable: false,
    },
    {
        id: "add-language",
        type: "system",
        name: "Add new language support",
        description: "Add support for a new language",
        icon: "languages",
        category: "i18n",
        keywords: ["language", "locale", "translation", "add"],
        inputHint: "What language to add?",
        inputExamples: ["Add French", "Add German", "Add Japanese"],
        promptTemplate: `Add support for a new language to the application.

User requirements: {{userInput}}

Steps to complete:
1. Create new translation file for the language (e.g., fr.json, de.json, ja.json)
2. Copy the default language file as a starting template
3. Translate all strings to the new language (or add placeholders for translation)
4. Add the new locale to the i18n configuration and supported locales list
5. Update language switcher UI to include the new language option
6. Handle language-specific formatting:
   - Date/time formats
   - Number and currency formatting
   - Pluralization rules (some languages have complex plural forms)
7. Add any language-specific fonts if needed (for CJK, Arabic, etc.)
8. Test all screens to ensure translations display correctly
9. Check for text overflow issues - some languages are longer than English
10. Update hreflang tags in SEO configuration`,
        isEditable: false,
    },
    {
        id: "rtl-support",
        type: "system",
        name: "RTL support",
        description: "Add RTL language support",
        icon: "flip-horizontal",
        category: "i18n",
        keywords: ["rtl", "right to left", "arabic", "hebrew", "direction"],
        inputHint: "Which RTL languages?",
        inputExamples: ["Arabic support", "Hebrew support", "All RTL languages"],
        promptTemplate: `Add right-to-left (RTL) language support for Arabic, Hebrew, or other RTL languages.

User requirements: {{userInput}}

Steps to complete:
1. Set up RTL detection based on current locale
2. Add dir="rtl" attribute to HTML/root element when RTL language is active
3. Update CSS/styles to support RTL:
   - Use logical properties (margin-inline-start vs margin-left)
   - Flip horizontal margins, paddings, and positioning
   - Mirror directional icons (arrows, chevrons)
   - Adjust text alignment
4. For web: Use CSS logical properties or RTL-specific stylesheets
5. For React Native: Use I18nManager.forceRTL() and restart handling
6. Handle bidirectional text (mixed LTR/RTL content)
7. Test all layouts flip correctly - navigation, forms, cards, etc.
8. Ensure animations and transitions work correctly in RTL
9. Add appropriate RTL fonts if the default fonts don't support the script
10. Test thoroughly with native speakers if possible`,
        isEditable: false,
    },
    {
        id: "locale-switcher",
        type: "system",
        name: "Add Language switcher",
        description: "Add language switcher UI",
        icon: "globe-2",
        category: "i18n",
        keywords: ["language", "switcher", "selector", "dropdown", "locale"],
        inputHint: "Where to place switcher?",
        inputExamples: ["In header", "Footer dropdown", "Floating button"],
        promptTemplate: `Add a language switcher UI component for users to change the application language.

User requirements: {{userInput}}

Steps to complete:
1. Create a language switcher component (dropdown, button group, or modal)
2. Display languages with their native names (Español, Français, 日本語)
3. Optionally include country flags (be mindful of political sensitivities)
4. Show current language as selected/highlighted
5. Implement language switching that:
   - Updates the app locale immediately
   - Persists the preference to storage
   - Updates URL if using locale-based routing
   - Reloads content in new language
6. Place the switcher in an accessible, consistent location (header, footer, settings)
7. Ensure keyboard accessibility for the switcher control
8. Add appropriate ARIA labels ("Select language", "Current language: English")
9. Consider showing language names in the user's current language AND native language
10. Handle the page refresh or seamless transition when language changes`,
        isEditable: false,
    },
    // ========================================================================
    // ⚡ PERFORMANCE CATEGORY
    // ========================================================================
    {
        id: "optimize-images",
        type: "system",
        name: "Optimize images",
        description: "Optimize images & add lazy loading",
        icon: "image",
        category: "performance",
        keywords: ["images", "optimize", "lazy", "loading", "compress"],
        inputHint: "Which images to optimize?",
        inputExamples: ["All images", "Hero images", "Product gallery"],
        promptTemplate: `Optimize images for better performance and faster page loads.

User requirements: {{userInput}}

Steps to complete:
1. Audit current images for optimization opportunities (size, format, dimensions)
2. Implement lazy loading for images below the fold:
   - For web: Use loading="lazy" attribute or Intersection Observer
   - For mobile: Use appropriate lazy loading library
3. Convert images to modern formats (WebP, AVIF) with fallbacks
4. Implement responsive images using srcset for different screen sizes
5. Set explicit width and height attributes to prevent layout shifts (CLS)
6. Optimize image file sizes - compress without visible quality loss
7. Use appropriate image component from the framework (Next.js Image, expo-image, etc.)
8. Implement placeholder/blur-up technique for large images
9. Consider using CDN or image optimization service for dynamic images
10. Add proper alt text to all images for accessibility
11. Remove unused images from the project to reduce bundle size`,
        isEditable: false,
    },
    {
        id: "add-analytics-tracking",
        type: "system",
        name: "Add analytics",
        description: "Add analytics tracking",
        icon: "bar-chart",
        category: "deploy",
        keywords: ["analytics", "tracking", "google", "plausible", "metrics"],
        inputHint: "Which analytics platform?",
        inputExamples: ["Google Analytics", "Plausible", "PostHog"],
        promptTemplate: `Add analytics tracking to monitor user behavior and app performance.

User requirements: {{userInput}}

Steps to complete:
1. Choose analytics platform based on requirements (Google Analytics, Plausible, PostHog, Mixpanel, etc.)
2. Create account and obtain tracking ID/API key
3. Install the analytics SDK or script:
   - For web: Add script tag or install npm package
   - For mobile: Install native SDK
4. Initialize analytics with proper configuration:
   - Set up environment-specific tracking IDs (dev/prod)
   - Configure data privacy settings
5. Implement page view tracking:
   - For web: Track route changes automatically
   - For mobile: Track screen views on navigation
6. Add custom event tracking for key user actions:
   - Sign up, login, purchase, form submissions
   - Feature usage, button clicks, errors
7. Set up user identification for logged-in users (respecting privacy)
8. Implement conversion tracking for business goals
9. Add analytics consent banner if required by GDPR/CCPA
10. Verify data is being collected correctly in analytics dashboard`,
        isEditable: false,
    }
];

// ============================================================================
// INTEGRATION ACTIONS - Dynamic actions based on connected integrations
// TODO: Enable when integration system is ready
// ============================================================================

/*
// ========================================================================
// 🗄️ SUPABASE - Database Actions (When connected)
// ========================================================================
export const SUPABASE_ACTIONS: Action[] = [
    // When NOT Connected
    {
        id: "connect-supabase",
        type: "dynamic",
        name: "Connect Supabase",
        description: "Connect Supabase to your project",
        icon: "database",
        category: "database",
        keywords: ["supabase", "connect", "database", "setup"],
        inputHint: "Ready to connect?",
        inputExamples: [],
        promptTemplate: "Connect Supabase to this project",
        requiredIntegration: undefined,
        isEditable: false,
    },
    // When Connected
    {
        id: "db-add-table",
        type: "dynamic",
        name: "Create table",
        description: "Create a new database table",
        icon: "table",
        category: "database",
        keywords: ["table", "create", "database", "schema"],
        inputHint: "What table to create?",
        inputExamples: ["Users table", "Products with price, name", "Orders table"],
        promptTemplate: "Create database table: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "db-add-relation",
        type: "dynamic",
        name: "Add relation",
        description: "Add relationship between tables",
        icon: "link",
        category: "database",
        keywords: ["relation", "foreign key", "join", "reference"],
        inputHint: "Which tables to relate?",
        inputExamples: ["Orders to Users", "Products to Categories", "Comments to Posts"],
        promptTemplate: "Add table relation: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "db-add-rls",
        type: "dynamic",
        name: "Add RLS policies",
        description: "Set up Row Level Security policies",
        icon: "shield",
        category: "database",
        keywords: ["rls", "security", "policy", "permissions"],
        inputHint: "What security rules?",
        inputExamples: ["Users can only see their data", "Public read, auth write", "Admin only"],
        promptTemplate: "Add RLS policies: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "db-seed",
        type: "dynamic",
        name: "Seed data",
        description: "Generate seed data for tables",
        icon: "database",
        category: "database",
        keywords: ["seed", "data", "mock", "sample", "test"],
        inputHint: "What data to generate?",
        inputExamples: ["10 sample users", "Product catalog", "Test orders"],
        promptTemplate: "Generate seed data: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "db-migrate",
        type: "dynamic",
        name: "Create migration",
        description: "Create a new database migration",
        icon: "arrow-right",
        category: "database",
        keywords: ["migration", "schema", "change", "alter"],
        inputHint: "What schema changes?",
        inputExamples: ["Add email column", "Rename table", "Add index"],
        promptTemplate: "Create migration: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "auth-setup",
        type: "dynamic",
        name: "Set up auth",
        description: "Set up Supabase Auth",
        icon: "lock",
        category: "database",
        keywords: ["auth", "authentication", "login", "signup"],
        inputHint: "What auth features?",
        inputExamples: ["Email/password", "With protected routes", "User profiles"],
        promptTemplate: "Set up Supabase Auth: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "auth-social",
        type: "dynamic",
        name: "Social login",
        description: "Add social login (Google, GitHub, etc.)",
        icon: "users",
        category: "database",
        keywords: ["social", "oauth", "google", "github", "login"],
        inputHint: "Which providers?",
        inputExamples: ["Google login", "GitHub auth", "All social providers"],
        promptTemplate: "Add social login: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "auth-magic-link",
        type: "dynamic",
        name: "Magic link auth",
        description: "Add magic link authentication",
        icon: "wand",
        category: "database",
        keywords: ["magic link", "passwordless", "email", "auth"],
        inputHint: "Any customization?",
        inputExamples: ["Custom email template", "Redirect URL", "Expiry time"],
        promptTemplate: "Add magic link auth: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "storage-setup",
        type: "dynamic",
        name: "Set up storage",
        description: "Set up Supabase Storage",
        icon: "folder",
        category: "database",
        keywords: ["storage", "files", "upload", "bucket"],
        inputHint: "What storage needs?",
        inputExamples: ["Public images bucket", "Private documents", "User uploads"],
        promptTemplate: "Set up storage: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "storage-upload",
        type: "dynamic",
        name: "File upload",
        description: "Add file upload functionality",
        icon: "upload",
        category: "database",
        keywords: ["upload", "file", "image", "document"],
        inputHint: "What type of uploads?",
        inputExamples: ["Image upload", "Document uploads", "Multiple files"],
        promptTemplate: "Add file upload: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "storage-avatar",
        type: "dynamic",
        name: "Avatar upload",
        description: "Add avatar upload for users",
        icon: "user-circle",
        category: "database",
        keywords: ["avatar", "profile", "picture", "image"],
        inputHint: "Any requirements?",
        inputExamples: ["With crop tool", "Size limits", "Default avatars"],
        promptTemplate: "Add avatar upload: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "realtime-subscribe",
        type: "dynamic",
        name: "Realtime subscription",
        description: "Add realtime subscriptions",
        icon: "radio",
        category: "database",
        keywords: ["realtime", "subscribe", "live", "updates"],
        inputHint: "What to subscribe to?",
        inputExamples: ["New messages", "Order updates", "Live comments"],
        promptTemplate: "Add realtime subscription: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "realtime-presence",
        type: "dynamic",
        name: "Presence indicators",
        description: "Add presence indicators",
        icon: "circle-dot",
        category: "database",
        keywords: ["presence", "online", "status", "live"],
        inputHint: "Where to show presence?",
        inputExamples: ["User online status", "Who's viewing", "Typing indicator"],
        promptTemplate: "Add presence indicators: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
    {
        id: "edge-function",
        type: "dynamic",
        name: "Edge function",
        description: "Create a Supabase Edge Function",
        icon: "function-square",
        category: "database",
        keywords: ["edge", "function", "serverless", "api"],
        inputHint: "What should the function do?",
        inputExamples: ["Send email", "Process webhook", "Generate PDF"],
        promptTemplate: "Create edge function: {{userInput}}",
        requiredIntegration: "supabase",
        isEditable: false,
    },
];

// ========================================================================
// 💳 PAYMENTS - Stripe/Razorpay Actions
// ========================================================================
export const PAYMENT_ACTIONS: Action[] = [
    // When NOT Connected
    {
        id: "connect-payments",
        type: "dynamic",
        name: "Connect payments",
        description: "Connect payment gateway",
        icon: "credit-card",
        category: "payments",
        keywords: ["payments", "connect", "stripe", "razorpay"],
        inputHint: "Which payment provider?",
        inputExamples: ["Stripe", "Razorpay"],
        promptTemplate: "Connect payment gateway: {{userInput}}",
        requiredIntegration: undefined,
        isEditable: false,
    },
    // When Connected
    {
        id: "payments-checkout",
        type: "dynamic",
        name: "Checkout flow",
        description: "Add checkout flow",
        icon: "shopping-cart",
        category: "payments",
        keywords: ["checkout", "payment", "buy", "purchase"],
        inputHint: "What checkout style?",
        inputExamples: ["Stripe Checkout", "Embedded form", "Multi-step"],
        promptTemplate: "Add checkout flow: {{userInput}}",
        requiredIntegration: "stripe",
        isEditable: false,
    },
    {
        id: "payments-subscription",
        type: "dynamic",
        name: "Subscription billing",
        description: "Set up subscription billing",
        icon: "repeat",
        category: "payments",
        keywords: ["subscription", "recurring", "billing", "plan"],
        inputHint: "What subscription model?",
        inputExamples: ["Monthly/yearly plans", "Usage-based", "Tiered pricing"],
        promptTemplate: "Set up subscriptions: {{userInput}}",
        requiredIntegration: "stripe",
        isEditable: false,
    },
    {
        id: "payments-one-time",
        type: "dynamic",
        name: "One-time payment",
        description: "Add one-time payment",
        icon: "banknote",
        category: "payments",
        keywords: ["one-time", "payment", "single", "purchase"],
        inputHint: "What are you selling?",
        inputExamples: ["Digital product", "Service fee", "Donation"],
        promptTemplate: "Add one-time payment: {{userInput}}",
        requiredIntegration: "stripe",
        isEditable: false,
    },
    {
        id: "payments-pricing-table",
        type: "dynamic",
        name: "Pricing table",
        description: "Add pricing table component",
        icon: "table-2",
        category: "payments",
        keywords: ["pricing", "table", "plans", "compare"],
        inputHint: "What pricing structure?",
        inputExamples: ["3 tier table", "With feature comparison", "Toggle monthly/yearly"],
        promptTemplate: "Add pricing table: {{userInput}}",
        requiredIntegration: "stripe",
        isEditable: false,
    },
    {
        id: "payments-portal",
        type: "dynamic",
        name: "Customer portal",
        description: "Add customer billing portal",
        icon: "user-cog",
        category: "payments",
        keywords: ["portal", "billing", "manage", "subscription"],
        inputHint: "What portal features?",
        inputExamples: ["Manage subscription", "Update payment method", "View invoices"],
        promptTemplate: "Add customer portal: {{userInput}}",
        requiredIntegration: "stripe",
        isEditable: false,
    },
    {
        id: "payments-webhook",
        type: "dynamic",
        name: "Payment webhooks",
        description: "Set up payment webhooks",
        icon: "webhook",
        category: "payments",
        keywords: ["webhook", "events", "notify", "sync"],
        inputHint: "What events to handle?",
        inputExamples: ["Successful payment", "Subscription changes", "Failed payments"],
        promptTemplate: "Set up payment webhooks: {{userInput}}",
        requiredIntegration: "stripe",
        isEditable: false,
    },
    {
        id: "payments-coupon",
        type: "dynamic",
        name: "Coupon support",
        description: "Add coupon/discount support",
        icon: "ticket",
        category: "payments",
        keywords: ["coupon", "discount", "promo", "code"],
        inputHint: "What discount types?",
        inputExamples: ["Percentage off", "Fixed amount", "First month free"],
        promptTemplate: "Add coupon support: {{userInput}}",
        requiredIntegration: "stripe",
        isEditable: false,
    },
    {
        id: "payments-trial",
        type: "dynamic",
        name: "Free trial",
        description: "Add free trial logic",
        icon: "clock",
        category: "payments",
        keywords: ["trial", "free", "period", "test"],
        inputHint: "What trial setup?",
        inputExamples: ["14 day trial", "No card required", "With limits"],
        promptTemplate: "Add free trial: {{userInput}}",
        requiredIntegration: "stripe",
        isEditable: false,
    },
];

// ========================================================================
// 📧 EMAIL - Resend Actions
// ========================================================================
export const EMAIL_ACTIONS: Action[] = [
    // When NOT Connected
    {
        id: "connect-resend",
        type: "dynamic",
        name: "Connect Resend",
        description: "Connect Resend for emails",
        icon: "mail",
        category: "email",
        keywords: ["resend", "email", "connect", "setup"],
        inputHint: "Ready to connect?",
        inputExamples: [],
        promptTemplate: "Connect Resend to this project",
        requiredIntegration: undefined,
        isEditable: false,
    },
    // When Connected
    {
        id: "email-welcome",
        type: "dynamic",
        name: "Welcome email",
        description: "Create welcome email template",
        icon: "mail-open",
        category: "email",
        keywords: ["welcome", "email", "onboarding", "signup"],
        inputHint: "What should welcome email include?",
        inputExamples: ["Getting started guide", "Feature highlights", "Support links"],
        promptTemplate: "Create welcome email: {{userInput}}",
        requiredIntegration: "resend",
        isEditable: false,
    },
    {
        id: "email-reset-password",
        type: "dynamic",
        name: "Password reset email",
        description: "Create password reset email",
        icon: "key",
        category: "email",
        keywords: ["password", "reset", "forgot", "email"],
        inputHint: "Any customization?",
        inputExamples: ["Custom branding", "Security tips", "Expiry notice"],
        promptTemplate: "Create password reset email: {{userInput}}",
        requiredIntegration: "resend",
        isEditable: false,
    },
    {
        id: "email-verification",
        type: "dynamic",
        name: "Verification email",
        description: "Create email verification flow",
        icon: "check-circle",
        category: "email",
        keywords: ["verification", "confirm", "email", "validate"],
        inputHint: "What verification flow?",
        inputExamples: ["Click to verify", "Code verification", "Magic link"],
        promptTemplate: "Create verification email: {{userInput}}",
        requiredIntegration: "resend",
        isEditable: false,
    },
    {
        id: "email-notification",
        type: "dynamic",
        name: "Notification email",
        description: "Create notification email",
        icon: "bell",
        category: "email",
        keywords: ["notification", "alert", "update", "email"],
        inputHint: "What notifications?",
        inputExamples: ["New comment", "Order update", "Activity digest"],
        promptTemplate: "Create notification email: {{userInput}}",
        requiredIntegration: "resend",
        isEditable: false,
    },
    {
        id: "email-newsletter",
        type: "dynamic",
        name: "Newsletter system",
        description: "Set up newsletter system",
        icon: "newspaper",
        category: "email",
        keywords: ["newsletter", "subscribe", "mailing list", "campaign"],
        inputHint: "What newsletter features?",
        inputExamples: ["Signup form", "Unsubscribe flow", "Templates"],
        promptTemplate: "Set up newsletter: {{userInput}}",
        requiredIntegration: "resend",
        isEditable: false,
    },
    {
        id: "email-react-template",
        type: "dynamic",
        name: "React Email template",
        description: "Create React Email template",
        icon: "code",
        category: "email",
        keywords: ["react email", "template", "component", "styled"],
        inputHint: "What template style?",
        inputExamples: ["Transactional", "Marketing", "Receipt"],
        promptTemplate: "Create React Email template: {{userInput}}",
        requiredIntegration: "resend",
        isEditable: false,
    },
];

// ========================================================================
// 🤖 AI FEATURES - Vercel AI SDK Actions
// ========================================================================
export const AI_ACTIONS: Action[] = [
    {
        id: "ai-chatbot",
        type: "dynamic",
        name: "AI chatbot",
        description: "Add AI chatbot to the app",
        icon: "bot",
        category: "ai",
        keywords: ["chatbot", "ai", "assistant", "conversation"],
        inputHint: "What should the chatbot do?",
        inputExamples: ["Customer support", "Product recommendations", "FAQ bot"],
        promptTemplate: "Add AI chatbot: {{userInput}}",
        requiredIntegration: "ai-sdk",
        isEditable: false,
    },
    {
        id: "ai-search",
        type: "dynamic",
        name: "AI search",
        description: "Add AI-powered search",
        icon: "search",
        category: "ai",
        keywords: ["search", "ai", "semantic", "intelligent"],
        inputHint: "What to search?",
        inputExamples: ["Product search", "Documentation", "Content search"],
        promptTemplate: "Add AI search: {{userInput}}",
        requiredIntegration: "ai-sdk",
        isEditable: false,
    },
    {
        id: "ai-summarize",
        type: "dynamic",
        name: "Content summarization",
        description: "Add content summarization",
        icon: "file-text",
        category: "ai",
        keywords: ["summarize", "tldr", "digest", "condense"],
        inputHint: "What to summarize?",
        inputExamples: ["Articles", "Long documents", "Meeting notes"],
        promptTemplate: "Add AI summarization: {{userInput}}",
        requiredIntegration: "ai-sdk",
        isEditable: false,
    },
    {
        id: "ai-generate-content",
        type: "dynamic",
        name: "AI content generation",
        description: "Add AI content generation",
        icon: "sparkles",
        category: "ai",
        keywords: ["generate", "content", "write", "create"],
        inputHint: "What content to generate?",
        inputExamples: ["Blog posts", "Product descriptions", "Social media"],
        promptTemplate: "Add AI content generation: {{userInput}}",
        requiredIntegration: "ai-sdk",
        isEditable: false,
    },
    {
        id: "ai-image-gen",
        type: "dynamic",
        name: "AI image generation",
        description: "Add AI image generation",
        icon: "image",
        category: "ai",
        keywords: ["image", "generate", "dall-e", "midjourney"],
        inputHint: "What images to generate?",
        inputExamples: ["Product images", "Avatars", "Illustrations"],
        promptTemplate: "Add AI image generation: {{userInput}}",
        requiredIntegration: "ai-sdk",
        isEditable: false,
    },
    {
        id: "ai-recommendations",
        type: "dynamic",
        name: "AI recommendations",
        description: "Add AI-powered recommendations",
        icon: "thumbs-up",
        category: "ai",
        keywords: ["recommendations", "personalize", "suggest", "similar"],
        inputHint: "What to recommend?",
        inputExamples: ["Products", "Content", "Users to follow"],
        promptTemplate: "Add AI recommendations: {{userInput}}",
        requiredIntegration: "ai-sdk",
        isEditable: false,
    },
    {
        id: "ai-moderation",
        type: "dynamic",
        name: "Content moderation",
        description: "Add AI content moderation",
        icon: "shield",
        category: "ai",
        keywords: ["moderation", "filter", "safety", "review"],
        inputHint: "What to moderate?",
        inputExamples: ["User comments", "Uploaded images", "Chat messages"],
        promptTemplate: "Add AI moderation: {{userInput}}",
        requiredIntegration: "ai-sdk",
        isEditable: false,
    },
    {
        id: "ai-rag",
        type: "dynamic",
        name: "RAG pipeline",
        description: "Set up RAG pipeline",
        icon: "database",
        category: "ai",
        keywords: ["rag", "retrieval", "augmented", "generation", "embeddings"],
        inputHint: "What knowledge base?",
        inputExamples: ["Documentation", "Product catalog", "Support articles"],
        promptTemplate: "Set up RAG pipeline: {{userInput}}",
        requiredIntegration: "ai-sdk",
        isEditable: false,
    },
];

// ========================================================================
// 📱 MOBILE - React Native Specific Actions
// ========================================================================
export const MOBILE_ACTIONS: Action[] = [
    {
        id: "rn-navigation",
        type: "dynamic",
        name: "Mobile navigation",
        description: "Set up/improve navigation",
        icon: "navigation",
        category: "mobile",
        keywords: ["navigation", "stack", "tabs", "drawer"],
        inputHint: "What navigation style?",
        inputExamples: ["Tab navigation", "Stack navigator", "Drawer menu"],
        promptTemplate: "Set up mobile navigation: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-deep-links",
        type: "dynamic",
        name: "Deep linking",
        description: "Add deep linking support",
        icon: "link",
        category: "mobile",
        keywords: ["deep link", "universal", "url", "scheme"],
        inputHint: "What links to support?",
        inputExamples: ["Product pages", "User profiles", "Custom scheme"],
        promptTemplate: "Add deep linking: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-push-notifications",
        type: "dynamic",
        name: "Push notifications",
        description: "Add push notifications",
        icon: "bell",
        category: "mobile",
        keywords: ["push", "notifications", "fcm", "apns"],
        inputHint: "What notifications?",
        inputExamples: ["Order updates", "Messages", "Reminders"],
        promptTemplate: "Add push notifications: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-biometrics",
        type: "dynamic",
        name: "Biometric auth",
        description: "Add biometric authentication",
        icon: "fingerprint",
        category: "mobile",
        keywords: ["biometric", "fingerprint", "face id", "touch id"],
        inputHint: "What to protect?",
        inputExamples: ["App login", "Sensitive actions", "Payments"],
        promptTemplate: "Add biometric auth: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-offline",
        type: "dynamic",
        name: "Offline support",
        description: "Add offline support",
        icon: "wifi-off",
        category: "mobile",
        keywords: ["offline", "sync", "cache", "local"],
        inputHint: "What to cache offline?",
        inputExamples: ["User data", "Recent content", "Full offline mode"],
        promptTemplate: "Add offline support: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-app-icon",
        type: "dynamic",
        name: "Update app icon",
        description: "Update app icon",
        icon: "square",
        category: "mobile",
        keywords: ["icon", "app icon", "launcher", "logo"],
        inputHint: "New icon details?",
        inputExamples: ["New icon uploaded", "Generate all sizes", "Adaptive icon"],
        promptTemplate: "Update app icon: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-splash-screen",
        type: "dynamic",
        name: "Splash screen",
        description: "Configure splash screen",
        icon: "monitor",
        category: "mobile",
        keywords: ["splash", "launch", "screen", "loading"],
        inputHint: "What splash design?",
        inputExamples: ["Logo centered", "Animated splash", "Brand colors"],
        promptTemplate: "Configure splash screen: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-camera",
        type: "dynamic",
        name: "Camera access",
        description: "Add camera functionality",
        icon: "camera",
        category: "mobile",
        keywords: ["camera", "photo", "capture", "scan"],
        inputHint: "What camera features?",
        inputExamples: ["Take photos", "QR scanner", "Video recording"],
        promptTemplate: "Add camera functionality: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-haptics",
        type: "dynamic",
        name: "Haptic feedback",
        description: "Add haptic feedback",
        icon: "vibrate",
        category: "mobile",
        keywords: ["haptic", "vibration", "feedback", "touch"],
        inputHint: "Where to add haptics?",
        inputExamples: ["Button presses", "Swipe actions", "Success/error"],
        promptTemplate: "Add haptic feedback: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
    {
        id: "rn-app-store",
        type: "dynamic",
        name: "App store prep",
        description: "Prepare for app store submission",
        icon: "store",
        category: "mobile",
        keywords: ["app store", "play store", "submit", "publish"],
        inputHint: "Which store?",
        inputExamples: ["iOS App Store", "Google Play", "Both stores"],
        promptTemplate: "Prepare for app store: {{userInput}}",
        requiredIntegration: "react-native",
        isEditable: false,
    },
];

// ========================================================================
// 💡 SUGGESTIONS - AI Analysis Actions
// ========================================================================
export const SUGGESTION_ACTIONS: Action[] = [
    {
        id: "suggest-features",
        type: "dynamic",
        name: "Feature suggestions",
        description: "AI analyzes competitors & suggests features",
        icon: "lightbulb",
        category: "suggestions",
        keywords: ["suggest", "features", "competitor", "ideas"],
        inputHint: "Any competitors to analyze?",
        inputExamples: ["Analyze competitor.com", "Suggest for SaaS", "E-commerce features"],
        promptTemplate: "Suggest features: {{userInput}}",
        requiredIntegration: undefined,
        isEditable: false,
    },
    {
        id: "suggest-improvements",
        type: "dynamic",
        name: "Improvement suggestions",
        description: "Analyze current app & suggest improvements",
        icon: "trending-up",
        category: "suggestions",
        keywords: ["improve", "optimize", "enhance", "better"],
        inputHint: "What to focus on?",
        inputExamples: ["Overall UX", "Performance", "Conversion rate"],
        promptTemplate: "Suggest improvements: {{userInput}}",
        requiredIntegration: undefined,
        isEditable: false,
    },
    {
        id: "suggest-monetization",
        type: "dynamic",
        name: "Monetization strategies",
        description: "Suggest monetization strategies",
        icon: "coins",
        category: "suggestions",
        keywords: ["monetize", "revenue", "pricing", "business"],
        inputHint: "Current business model?",
        inputExamples: ["Free app to paid", "SaaS pricing", "Marketplace model"],
        promptTemplate: "Suggest monetization: {{userInput}}",
        requiredIntegration: undefined,
        isEditable: false,
    },
    {
        id: "audit-security",
        type: "dynamic",
        name: "Security audit",
        description: "Run security audit",
        icon: "shield-check",
        category: "suggestions",
        keywords: ["security", "audit", "vulnerabilities", "safe"],
        inputHint: "What to audit?",
        inputExamples: ["Full security scan", "Auth system", "API endpoints"],
        promptTemplate: "Run security audit: {{userInput}}",
        requiredIntegration: undefined,
        isEditable: false,
    },
    {
        id: "audit-performance",
        type: "dynamic",
        name: "Performance audit",
        description: "Run performance audit",
        icon: "activity",
        category: "suggestions",
        keywords: ["performance", "audit", "speed", "lighthouse"],
        inputHint: "Which pages?",
        inputExamples: ["Homepage", "All pages", "Checkout flow"],
        promptTemplate: "Run performance audit: {{userInput}}",
        requiredIntegration: undefined,
        isEditable: false,
    },
    {
        id: "audit-ux",
        type: "dynamic",
        name: "UX audit",
        description: "Run UX audit with suggestions",
        icon: "eye",
        category: "suggestions",
        keywords: ["ux", "audit", "usability", "user experience"],
        inputHint: "What user flows?",
        inputExamples: ["Onboarding flow", "Checkout UX", "Navigation"],
        promptTemplate: "Run UX audit: {{userInput}}",
        requiredIntegration: undefined,
        isEditable: false,
    },
];
*/

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

// Get actions by category
export function getActionsByCategory(category: string): Action[] {
    return SYSTEM_ACTIONS.filter((action) => action.category === category);
}

// Search actions by query
export function searchActions(query: string): Action[] {
    const lowerQuery = query.toLowerCase();
    return SYSTEM_ACTIONS.filter(
        (action) =>
            action.name.toLowerCase().includes(lowerQuery) ||
            action.description.toLowerCase().includes(lowerQuery) ||
            action.keywords.some((keyword) => keyword.toLowerCase().includes(lowerQuery))
    );
}

// ============================================================================
// ACTION CATEGORIES CONFIGURATION
// ============================================================================

export const ACTION_CATEGORIES: ActionCategoryMeta[] = [
    {
        id: "recent",
        label: "Recent",
        description: "Recently used actions",
        icon: "clock",
    },
    {
        id: "design",
        label: "Design & UI",
        description: "Theme, layout, animations, branding",
        icon: "palette",
    },
    {
        id: "accessibility",
        label: "Accessibility",
        description: "ARIA, keyboard nav, screen readers",
        icon: "accessibility",
    },
    {
        id: "seo",
        label: "SEO",
        description: "Meta tags, structured data, sitemaps",
        icon: "search",
    },
    {
        id: "content",
        label: "Content",
        description: "Copy, testimonials, FAQ, legal pages",
        icon: "file-text",
    },
    {
        id: "i18n",
        label: "Internationalization",
        description: "Multi-language, RTL, translations",
        icon: "globe",
    },
    {
        id: "performance",
        label: "Performance",
        description: "Images, bundle size, caching, PWA",
        icon: "zap",
    },
    {
        id: "deploy",
        label: "Deploy & Config",
        description: "Env vars, error tracking, CI/CD",
        icon: "rocket",
    },
    // Integration categories (commented out for now)
    /*
    {
        id: "database",
        label: "Database",
        description: "Tables, RLS, auth, storage (Supabase)",
        icon: "database",
    },
    {
        id: "payments",
        label: "Payments",
        description: "Checkout, subscriptions, billing",
        icon: "credit-card",
    },
    {
        id: "email",
        label: "Email",
        description: "Templates, newsletters, notifications",
        icon: "mail",
    },
    {
        id: "ai",
        label: "AI Features",
        description: "Chatbot, search, generation, RAG",
        icon: "bot",
    },
    {
        id: "mobile",
        label: "Mobile",
        description: "Navigation, push, biometrics (RN only)",
        icon: "smartphone",
    },
    {
        id: "suggestions",
        label: "Suggestions",
        description: "Feature ideas, audits, improvements",
        icon: "lightbulb",
    },
    */
    {
        id: "custom",
        label: "My Actions",
        description: "Your saved custom actions",
        icon: "star",
    },
];

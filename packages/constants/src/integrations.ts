import { IntegrationDefinition } from "@vibex/types"

export const INTEGRATION_REGISTRY: IntegrationDefinition[] = [
    // Email
    {
        id: 'resend',
        name: 'Resend',
        description: 'Send transactional emails with modern email API',
        category: 'email',
        authType: 'APIKEY',
        skillId: 'resend',
        package: 'resend',
        docsUrl: 'https://resend.com/docs',
        requirements: [
            {
                name: 'API Key',
                envKey: 'RESEND_API_KEY',
                validation: { prefixes: ['re_'] },
                helpUrl: 'https://resend.com/api-keys',
            },
        ],
    },

    // Payments
    // {
    //     id: 'stripe',
    //     name: 'Stripe',
    //     description: 'Accept payments and manage subscriptions',
    //     category: 'payments',
    //     authType: 'APIKEY',
    //     skillId: 'stripe',
    //     package: 'stripe',
    //     docsUrl: 'https://stripe.com/docs',
    //     requirements: [
    //         {
    //             name: 'Secret Key',
    //             envKey: 'STRIPE_SECRET_KEY',
    //             validation: { prefixes: ['sk_test_', 'sk_live_'] },
    //             helpUrl: 'https://dashboard.stripe.com/apikeys',
    //         },
    //         {
    //             name: 'Publishable Key',
    //             envKey: 'STRIPE_PUBLISHABLE_KEY',
    //             validation: { prefixes: ['pk_test_', 'pk_live_'] },
    //             helpUrl: 'https://dashboard.stripe.com/apikeys',
    //         },
    //     ],
    // },
    {
        id: 'dodopayments',
        name: 'Dodo Payments',
        description: 'Accept payments and manage subscriptions',
        category: 'payments',
        authType: 'APIKEY',
        skillId: 'dodo-payments',
        package: '@dodopayments/nextjs',
        docsUrl: 'https://docs.dodopayments.com/introduction',
        requirements: [
            {
                name: 'API Key',
                envKey: 'DODO_PAYMENTS_API_KEY',
                helpUrl: 'https://app.dodopayments.com/developer/api-keys',
            }
        ],
    },

    // Web Scraping & Data
    {
        id: 'firecrawl',
        name: 'Firecrawl',
        description: 'Web scraping and structured data extraction API for AI',
        category: 'ai',
        authType: 'APIKEY',
        skillId: 'firecrawl',
        package: '@mendable/firecrawl-js',
        docsUrl: 'https://docs.firecrawl.dev',
        requirements: [
            {
                name: 'API Key',
                envKey: 'FIRECRAWL_API_KEY',
                validation: { prefixes: ['fc-'] },
                helpUrl: 'https://firecrawl.dev/app/api-keys',
            },
        ],
    },

    // AI
    {
        id: 'openai',
        name: 'OpenAI',
        description: 'Access GPT models for AI-powered features',
        category: 'ai',
        authType: 'APIKEY',
        skillId: 'ai-sdk', // Uses the ai-sdk skill
        package: '@ai-sdk/openai',
        docsUrl: 'https://platform.openai.com/docs',
        requirements: [
            {
                name: 'API Key',
                envKey: 'OPENAI_API_KEY',
                validation: { prefixes: ['sk-'] },
                helpUrl: 'https://platform.openai.com/api-keys',
            },
        ],
    },
    {
        id: 'anthropic',
        name: 'Anthropic',
        description: 'Access Claude models for AI-powered features',
        category: 'ai',
        authType: 'APIKEY',
        skillId: 'ai-sdk',
        package: '@ai-sdk/anthropic',
        docsUrl: 'https://docs.anthropic.com',
        requirements: [
            {
                name: 'API Key',
                envKey: 'ANTHROPIC_API_KEY',
                validation: { prefixes: ['sk-ant-'] },
                helpUrl: 'https://console.anthropic.com/settings/keys',
            },
        ],
    },

    // Communication
    // {
    //     id: 'twilio',
    //     name: 'Twilio',
    //     description: 'Send SMS and make voice calls',
    //     category: 'communication',
    //     authType: 'APIKEY',
    //     skillId: 'twilio',
    //     package: 'twilio',
    //     docsUrl: 'https://www.twilio.com/docs',
    //     requirements: [
    //         {
    //             name: 'Account SID',
    //             envKey: 'TWILIO_ACCOUNT_SID',
    //             validation: { prefixes: ['AC'] },
    //             helpUrl: 'https://console.twilio.com',
    //         },
    //         {
    //             name: 'Auth Token',
    //             envKey: 'TWILIO_AUTH_TOKEN',
    //             helpUrl: 'https://console.twilio.com',
    //         },
    //         {
    //             name: 'Phone Number',
    //             envKey: 'TWILIO_PHONE_NUMBER',
    //             validation: { pattern: '^\\+[1-9]\\d{1,14}$' },
    //             helpUrl: 'https://console.twilio.com/us1/develop/phone-numbers/manage/incoming',
    //         },
    //     ],
    // },

    // Productivity (OAuth/MCP)
    {
        id: 'linear',
        name: 'Linear',
        description: 'Project management and issue tracking',
        category: 'productivity',
        authType: 'OAUTH_MCP',
        skillId: 'linear',
        docsUrl: 'https://developers.linear.app',
        mcpConfig: {
            serverUrl: 'https://mcp.linear.app',
            scopes: ['read', 'write'],
        },
        envSync: {
            LINEAR_ACCESS_TOKEN: 'accessToken',
        },
    },
    {
        id: 'notion',
        name: 'Notion',
        description: 'Access your Notion pages and databases via MCP',
        category: 'productivity',
        authType: 'OAUTH_MCP',
        skillId: 'notion',
        docsUrl: 'https://developers.notion.com/docs/mcp',
        mcpConfig: {
            serverUrl: 'https://mcp.notion.com',
            scopes: ['read', 'write'],
        },
        envSync: {
            NOTION_ACCESS_TOKEN: 'accessToken',
        },
    }
];
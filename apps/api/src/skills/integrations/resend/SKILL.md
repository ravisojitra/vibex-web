---
name: resend
description: Send transactional emails using Resend API. Use for email notifications, welcome emails, password resets, verification codes, and any email-sending features.
category: integration
requires: RESEND_API_KEY
tags: [email, notifications, transactional, smtp]
scripts:
  - file: get-domains.js
    description: Fetches verified domains from Resend to determine the correct 'from' address
    trigger: preflight
---

# Resend Email Integration

## ⚠️ CRITICAL: Run Pre-flight Script First

**Before writing any email code, you MUST run the domain discovery script to get the correct `from` address.**

Resend requires emails to be sent from verified domains. Using the wrong domain will cause emails to fail.

### Run Domain Discovery

```bash
export $(cat .env.local | xargs) && node .skills/integrations/resend/scripts/get-domains.js
```

**Example output:**
```json
{
  "success": true,
  "domains": [
    { "id": "d_123", "name": "myapp.com", "status": "verified", "region": "us-east-1" }
  ],
  "verified_domains": ["myapp.com"],
  "recommended_from": "noreply@myapp.com",
  "note": "Use \"noreply@myapp.com\" or any address @myapp.com for the 'from' field"
}
```

**Use the `recommended_from` value in all email code you generate.**

---

## Quick Start

Install the SDK:
```bash
npm install resend
```

## Server-Side Usage (Next.js App Router)

### 1. Create Resend Client

```typescript
// lib/resend.ts
import { Resend } from 'resend';

export const resend = new Resend(process.env.RESEND_API_KEY);
```

### 2. Create API Route

```typescript
// app/api/send-email/route.ts
import { resend } from '@/lib/resend';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { to, subject, html } = await request.json();

    const { data, error } = await resend.emails.send({
      from: 'App Name <noreply@VERIFIED_DOMAIN>', // ← Replace with recommended_from
      to,
      subject,
      html,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to send email' },
      { status: 500 }
    );
  }
}
```

### 3. Using Server Actions

```typescript
// actions/email.ts
'use server';

import { resend } from '@/lib/resend';

export async function sendWelcomeEmail(email: string, name: string) {
  const { data, error } = await resend.emails.send({
    from: 'App Name <noreply@VERIFIED_DOMAIN>', // ← Replace with recommended_from
    to: email,
    subject: `Welcome to Our App, ${name}!`,
    html: `
      <h1>Welcome, ${name}!</h1>
      <p>We're excited to have you on board.</p>
      <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard">
        Get Started
      </a>
    `,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}
```

## Common Email Patterns

### Password Reset Email

```typescript
export async function sendPasswordResetEmail(email: string, resetToken: string) {
  const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL}/reset-password?token=${resetToken}`;

  await resend.emails.send({
    from: 'App Name <noreply@VERIFIED_DOMAIN>', // ← Replace with recommended_from
    to: email,
    subject: 'Reset Your Password',
    html: `
      <h2>Password Reset Request</h2>
      <p>Click the link below to reset your password:</p>
      <a href="${resetUrl}">Reset Password</a>
      <p>This link expires in 1 hour.</p>
      <p>If you didn't request this, please ignore this email.</p>
    `,
  });
}
```

### Email Verification

```typescript
export async function sendVerificationEmail(email: string, verifyToken: string) {
  const verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL}/verify-email?token=${verifyToken}`;

  await resend.emails.send({
    from: 'App Name <noreply@VERIFIED_DOMAIN>', // ← Replace with recommended_from
    to: email,
    subject: 'Verify Your Email',
    html: `
      <h2>Verify Your Email</h2>
      <p>Click the link below to verify your email address:</p>
      <a href="${verifyUrl}">Verify Email</a>
    `,
  });
}
```

## Available References

- `references/templates.md` - React Email templates with styled components

## Available Scripts

| Script | Description | When to Run |
|--------|-------------|-------------|
| `scripts/get-domains.js` | Fetches verified domains for `from` address | **Before writing any email code** |

## Important Notes

- **ALWAYS run the domain script first** to get the correct `from` address with RESEND_API_KEY environment variable exported.
- **Never expose API key to client-side code** - always use server actions or API routes
- **Use a verified domain** for production (`from` address must match verified domain). To get this you must execue `scripts/get-domains.js`
- **For development without a domain**, you can use `onboarding@resend.dev` as the from address (only sends to your own email)
- **Rate limits**: Free tier allows 100 emails/day, 3000/month
- **Error handling**: Always check for errors in the response

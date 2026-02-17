# React Email Templates for Resend

> **Note:** Before using these templates, run the domain discovery script to get your verified domain:
> ```bash
> node .skills/integrations/resend/scripts/get-domains.js
> ```
> Replace `VERIFIED_DOMAIN` in all examples with your actual domain from the script output.

## Setup React Email

```bash
npm install @react-email/components
```

## Base Email Template

```typescript
// emails/base-template.tsx
import {
  Body,
  Container,
  Head,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components';

interface BaseEmailProps {
  preview: string;
  children: React.ReactNode;
}

export function BaseEmail({ preview, children }: BaseEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={main}>
        <Container style={container}>
          {children}
        </Container>
      </Body>
    </Html>
  );
}

const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
};

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 48px',
  marginBottom: '64px',
  borderRadius: '5px',
  maxWidth: '600px',
};
```

## Welcome Email Template

```typescript
// emails/welcome-email.tsx
import {
  Button,
  Heading,
  Hr,
  Link,
  Section,
  Text,
} from '@react-email/components';
import { BaseEmail } from './base-template';

interface WelcomeEmailProps {
  name: string;
  dashboardUrl: string;
}

export function WelcomeEmail({ name, dashboardUrl }: WelcomeEmailProps) {
  return (
    <BaseEmail preview={`Welcome to Our App, ${name}!`}>
      <Heading style={heading}>Welcome, {name}!</Heading>

      <Text style={paragraph}>
        We're excited to have you on board. Your account is now ready to use.
      </Text>

      <Section style={buttonContainer}>
        <Button style={button} href={dashboardUrl}>
          Go to Dashboard
        </Button>
      </Section>

      <Hr style={hr} />

      <Text style={footer}>
        If you have any questions, reply to this email or contact us at{' '}
        <Link href="mailto:support@VERIFIED_DOMAIN">support@VERIFIED_DOMAIN</Link>
      </Text>
    </BaseEmail>
  );
}

const heading = {
  fontSize: '24px',
  fontWeight: 'bold',
  marginBottom: '24px',
};

const paragraph = {
  fontSize: '16px',
  lineHeight: '26px',
  marginBottom: '24px',
};

const buttonContainer = {
  textAlign: 'center' as const,
  marginBottom: '24px',
};

const button = {
  backgroundColor: '#000',
  borderRadius: '5px',
  color: '#fff',
  fontSize: '16px',
  fontWeight: 'bold',
  textDecoration: 'none',
  textAlign: 'center' as const,
  display: 'block',
  padding: '12px 24px',
};

const hr = {
  borderColor: '#e6ebf1',
  margin: '20px 0',
};

const footer = {
  color: '#8898aa',
  fontSize: '12px',
};
```

## Password Reset Template

```typescript
// emails/password-reset-email.tsx
import {
  Button,
  Heading,
  Hr,
  Section,
  Text,
} from '@react-email/components';
import { BaseEmail } from './base-template';

interface PasswordResetEmailProps {
  resetUrl: string;
  expiresIn: string;
}

export function PasswordResetEmail({ resetUrl, expiresIn }: PasswordResetEmailProps) {
  return (
    <BaseEmail preview="Reset your password">
      <Heading style={heading}>Reset Your Password</Heading>

      <Text style={paragraph}>
        We received a request to reset your password. Click the button below to
        create a new password.
      </Text>

      <Section style={buttonContainer}>
        <Button style={button} href={resetUrl}>
          Reset Password
        </Button>
      </Section>

      <Text style={paragraph}>
        This link will expire in {expiresIn}.
      </Text>

      <Hr style={hr} />

      <Text style={footer}>
        If you didn't request this password reset, you can safely ignore this email.
        Your password will remain unchanged.
      </Text>
    </BaseEmail>
  );
}

const heading = {
  fontSize: '24px',
  fontWeight: 'bold',
  marginBottom: '24px',
};

const paragraph = {
  fontSize: '16px',
  lineHeight: '26px',
  marginBottom: '24px',
};

const buttonContainer = {
  textAlign: 'center' as const,
  marginBottom: '24px',
};

const button = {
  backgroundColor: '#000',
  borderRadius: '5px',
  color: '#fff',
  fontSize: '16px',
  fontWeight: 'bold',
  textDecoration: 'none',
  textAlign: 'center' as const,
  display: 'block',
  padding: '12px 24px',
};

const hr = {
  borderColor: '#e6ebf1',
  margin: '20px 0',
};

const footer = {
  color: '#8898aa',
  fontSize: '12px',
};
```

## Using Templates with Resend

```typescript
// lib/send-email.ts
import { resend } from './resend';
import { render } from '@react-email/render';
import { WelcomeEmail } from '@/emails/welcome-email';
import { PasswordResetEmail } from '@/emails/password-reset-email';

// IMPORTANT: Replace VERIFIED_DOMAIN with your actual verified domain
// Run: node .skills/integrations/resend/scripts/get-domains.js
const FROM_ADDRESS = 'Your App <noreply@VERIFIED_DOMAIN>';

export async function sendWelcomeEmail(to: string, name: string) {
  const html = await render(
    WelcomeEmail({
      name,
      dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`,
    })
  );

  return resend.emails.send({
    from: FROM_ADDRESS,
    to,
    subject: `Welcome to Our App, ${name}!`,
    html,
  });
}

export async function sendPasswordResetEmail(to: string, resetToken: string) {
  const html = await render(
    PasswordResetEmail({
      resetUrl: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password?token=${resetToken}`,
      expiresIn: '1 hour',
    })
  );

  return resend.emails.send({
    from: FROM_ADDRESS,
    to,
    subject: 'Reset Your Password',
    html,
  });
}
```

## Preview Emails Locally

```bash
# Add to package.json scripts
"email:dev": "email dev --dir emails"
```

Run `npm run email:dev` to preview emails at `http://localhost:3000`.

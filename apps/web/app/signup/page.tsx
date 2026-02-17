"use client";

import { AuthLayout } from "@/components/auth/auth-layout";
import { AuthForm } from "@/components/auth/auth-form";

export default function SignUpPage() {
    return (
        <AuthLayout
            title="Create an account"
            subtitle="Start building superior interfaces today."
        >
            <AuthForm type="signup" />
        </AuthLayout>
    );
}


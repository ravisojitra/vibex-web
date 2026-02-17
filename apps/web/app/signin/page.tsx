"use client";

import { AuthLayout } from "@/components/auth/auth-layout";
import { AuthForm } from "@/components/auth/auth-form";

export default function SignInPage() {
    return (
        <AuthLayout
            title="Welcome back"
            subtitle="Login to your account to continue building."
        >
            <AuthForm type="signin" />
        </AuthLayout>
    );
}


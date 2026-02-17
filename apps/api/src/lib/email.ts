import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export const sendOtpEmail = async (subject: string, email: string, otp: string) => {
    const { data, error } = await resend.emails.send({
        from: "Vibex <noreply@updates.vibex.new>",
        to: email,
        subject: subject,
        html: `
<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
    <h2 style="color: #333;">${subject}</h2>
    <p style="color: #666; font-size: 16px;">
        Use the code below to ${subject}:
    </p>
    <div style="background: #f4f4f5; padding: 24px; border-radius: 8px; text-align: center; margin: 24px 0;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #18181b;">
            ${otp}
        </span>
    </div>
    <p style="color: #999; font-size: 14px;">
        This code expires in 5 minutes. If you didn't request this code, you can safely ignore this email.
    </p>
</div>
`,
    });

    if (error) {
        console.error("Resend error:", error);
        throw new Error(error.message);
    }

    console.log("Email sent successfully:", data);
    return data;
}
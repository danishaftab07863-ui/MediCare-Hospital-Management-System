
import nodemailer from "nodemailer";

let transporter = null;

const getTransporter = () => {
    if (transporter) {
        return transporter;
    }

    const {
        EMAIL_HOST,
        EMAIL_PORT,
        EMAIL_SECURE,
        EMAIL_USER,
        EMAIL_PASS,
    } = process.env;

    // SMTP Debug Information
    console.log("\n========== SMTP DEBUG ==========");
    console.log("HOST:", EMAIL_HOST || "MISSING");
    console.log("PORT:", EMAIL_PORT || "MISSING");
    console.log("SECURE:", EMAIL_SECURE || "MISSING");
    console.log("USER:", EMAIL_USER || "MISSING");
    console.log("PASSWORD EXISTS:", Boolean(EMAIL_PASS));
    console.log("================================\n");

    if (
        !EMAIL_HOST ||
        !EMAIL_PORT ||
        !EMAIL_USER ||
        !EMAIL_PASS
    ) {
        console.warn("Email skipped: SMTP configuration is missing.");
        return null;
    }

    transporter = nodemailer.createTransport({
        host: EMAIL_HOST,
        port: Number(EMAIL_PORT),
        secure: EMAIL_SECURE === "true",
        auth: {
            user: EMAIL_USER,
            pass: EMAIL_PASS,
        },
    });

    return transporter;
};

// Escape HTML characters for email security
const escapeHtml = (value = "") => {
    return String(value).replace(/[&<>"']/g, (character) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };

        return entities[character];
    });
};

export const sendEmail = async ({
    to,
    subject,
    title,
    message,
}) => {
    try {
        if (!to || !subject || !title || !message) {
            console.warn(
                "Email skipped: required email fields are missing."
            );

            return false;
        }

        const mailTransporter = getTransporter();

        if (!mailTransporter) {
            return false;
        }

        const safeTitle = escapeHtml(title);
        const safeMessage = escapeHtml(message);

        const result = await mailTransporter.sendMail({
            from: {
                name: "MediCare Hospital",
                address: process.env.EMAIL_FROM || process.env.EMAIL_USER,
            },

            to,
            subject,

            text: `${title}\n\n${message}\n\nMediCare Hospital Management System`,

            html: `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                    <title>${safeTitle}</title>
                </head>

                <body style="margin:0;padding:30px 15px;background:#f1f5f9;font-family:Arial,sans-serif;">

                    <div style="max-width:560px;margin:auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">

                        <div style="background:#10243e;padding:25px;text-align:center;">

                            <h1 style="margin:0;color:#ffffff;font-size:25px;">
                                Medi<span style="color:#2dd4bf;">Care</span>
                            </h1>

                            <p style="margin:8px 0 0;color:#cbd5e1;font-size:12px;">
                                HOSPITAL MANAGEMENT SYSTEM
                            </p>

                        </div>

                        <div style="padding:30px;">

                            <h2 style="margin:0 0 15px;color:#10243e;font-size:21px;">
                                ${safeTitle}
                            </h2>

                            <p style="margin:0;color:#475569;font-size:15px;line-height:1.8;">
                                ${safeMessage}
                            </p>

                        </div>

                        <div style="padding:18px;background:#f8fafc;text-align:center;border-top:1px solid #e2e8f0;">

                            <p style="margin:0;color:#64748b;font-size:11px;">
                                This is an automated notification from MediCare.
                            </p>

                        </div>

                    </div>

                </body>
                </html>
            `,
        });

        console.log(
            "Email sent successfully:",
            result.messageId
        );

        return true;

    } catch (error) {
        console.error(
            "Email sending failed:",
            error.message
        );

        return false;
    }
};

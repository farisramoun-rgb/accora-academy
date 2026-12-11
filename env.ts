import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  NEXTAUTH_SECRET: z.string().min(1),
  NEXTAUTH_URL: z.string().url().optional(),
  EXPERIENTIAL_LABS_API_KEY: z.string().min(1).optional(),
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  STRIPE_PUBLISHABLE_KEY: z.string().startsWith("pk_"),
  ARCJET_KEY: z.string().startsWith("ajkey_"),
  RESEND_API_KEY: z.string().startsWith("re_"),
  REDIS_URL: z.string().url().optional(),
  UPLOADTHING_SECRET: z.string().optional(),
  UPLOADTHING_APP_ID: z.string().optional(),
});

const clientEnvSchema = z.object({
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().startsWith("pk_"),
});

export function validateEnv() {
  const serverParsed = serverEnvSchema.safeParse(process.env);
  const clientParsed = clientEnvSchema.safeParse(process.env);

  const errors: string[] = [];

  if (!serverParsed.success) {
    for (const issue of serverParsed.error.issues) {
      errors.push(`SERVER: ${issue.path.join(".")}: ${issue.message}`);
    }
  }

  if (!clientParsed.success) {
    for (const issue of clientParsed.error.issues) {
      errors.push(`CLIENT: ${issue.path.join(".")}: ${issue.message}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Environment validation failed:\n${errors.join("\n")}\n\nAdd these to your .env.local file.`
    );
  }

  return {
    server: serverParsed.data,
    client: clientParsed.data,
  };
}

import { z } from "zod";

export const accountSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  bio: z.string().max(500, "Bio must be 500 characters or less").optional(),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const profileSchema = z.object({
  bio: z.string().max(500).optional(),
  certifications: z.array(z.string()),
  studyGoal: z.string().optional(),
  dailyGoal: z.number().min(5).max(180).default(30),
  preferredLang: z.string().default("en"),
});

export type AccountInput = z.infer<typeof accountSchema>;
export type PasswordInput = z.infer<typeof passwordSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;

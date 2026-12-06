export interface UserSession {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export interface UserProfile {
  id: string;
  userId: string;
  bio?: string | null;
  certifications: string[];
  studyGoal?: string | null;
  dailyGoal: number;
  preferredLang: string;
}

export interface AuthError {
  type: "credentials" | "email" | "password" | "general";
  message: string;
}

export interface LoginFormData {
  email: string;
  password: string;
}

export interface RegisterFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface OnboardingData {
  certifications: string[];
  studyGoal: string;
  dailyGoal: number;
  preferredLang: string;
}

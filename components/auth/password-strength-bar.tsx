"use client";

interface PasswordStrengthBarProps {
  password: string;
}

export function PasswordStrengthBar({ password }: PasswordStrengthBarProps) {
  const calculateStrength = (pwd: string): { strength: number; label: string; color: string } => {
    let strength = 0;

    // Length checks
    if (pwd.length >= 8) strength += 1;
    if (pwd.length >= 12) strength += 1;
    if (pwd.length >= 16) strength += 1;

    // Character variety checks
    if (/[a-z]/.test(pwd)) strength += 1;
    if (/[A-Z]/.test(pwd)) strength += 1;
    if (/[0-9]/.test(pwd)) strength += 1;
    if (/[^a-zA-Z0-9]/.test(pwd)) strength += 1;

    // Determine label and color
    if (strength < 2) {
      return { strength: 1, label: "Weak", color: "bg-red-500" };
    } else if (strength < 4) {
      return { strength: 2, label: "Fair", color: "bg-orange-500" };
    } else if (strength < 6) {
      return { strength: 3, label: "Good", color: "bg-yellow-500" };
    } else {
      return { strength: 4, label: "Strong", color: "bg-green-500" };
    }
  };

  if (!password) {
    return null;
  }

  const { strength, label, color } = calculateStrength(password);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Password strength:</span>
        <span className={`text-xs font-medium ${
          label === "Weak" ? "text-red-500" :
          label === "Fair" ? "text-orange-500" :
          label === "Good" ? "text-yellow-500" :
          "text-green-500"
        }`}>
          {label}
        </span>
      </div>
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((bar) => (
          <div
            key={bar}
            className={`h-1 flex-1 rounded-full transition-colors ${
              bar <= strength ? color : "bg-secondary"
            }`}
          />
        ))}
      </div>
      <ul className="text-xs text-muted-foreground space-y-1">
        <li className={`flex items-center gap-1 ${password.length >= 8 ? "text-foreground" : ""}`}>
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${password.length >= 8 ? "bg-green-500" : "bg-secondary"}`} />
          At least 8 characters
        </li>
        <li className={`flex items-center gap-1 ${/[A-Z]/.test(password) ? "text-foreground" : ""}`}>
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${/[A-Z]/.test(password) ? "bg-green-500" : "bg-secondary"}`} />
          One uppercase letter
        </li>
        <li className={`flex items-center gap-1 ${/[a-z]/.test(password) ? "text-foreground" : ""}`}>
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${/[a-z]/.test(password) ? "bg-green-500" : "bg-secondary"}`} />
          One lowercase letter
        </li>
        <li className={`flex items-center gap-1 ${/[0-9]/.test(password) ? "text-foreground" : ""}`}>
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${/[0-9]/.test(password) ? "bg-green-500" : "bg-secondary"}`} />
          One number
        </li>
      </ul>
    </div>
  );
}

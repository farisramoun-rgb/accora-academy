import { authenticator } from "otplib";
import QRCode from "qrcode";
import { hash, compare } from "bcryptjs";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

const BACKUP_CODE_COUNT = 8;

function generateBackupCode(): string {
  // 10 hex chars, grouped for readability (e.g. "3f9a-2b7c1d") — plaintext shown to the user
  // exactly once at enrollment time; only the bcrypt hash is ever persisted.
  const raw = randomBytes(5).toString("hex");
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/** Starts enrollment: generates and persists a secret (not yet "enabled" until confirmed with a
 * real code in confirmTwoFactor) and returns a scannable QR code plus the manual-entry key. */
export async function startTwoFactorEnrollment(userId: string, accountEmail: string) {
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(accountEmail, "Accora Academy", secret);
  const qrCodeDataUrl = await QRCode.toDataURL(otpauth);

  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorSecret: secret, twoFactorEnabled: false, twoFactorBackupCodes: [] },
  });

  return { secret, qrCodeDataUrl };
}

/** Verifies the enrollment code against the pending secret, then turns 2FA on and issues one
 * set of backup codes (shown once, only their hashes are stored). */
export async function confirmTwoFactorEnrollment(userId: string, code: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { twoFactorSecret: true } });
  if (!user?.twoFactorSecret) {
    throw new Error("No two-factor enrollment in progress.");
  }
  if (!authenticator.check(code, user.twoFactorSecret)) {
    throw new Error("Invalid code. Check your authenticator app and try again.");
  }

  const backupCodes = Array.from({ length: BACKUP_CODE_COUNT }, generateBackupCode);
  const hashedCodes = await Promise.all(backupCodes.map((c) => hash(c, 10)));

  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: true, twoFactorBackupCodes: hashedCodes },
  });

  return { backupCodes };
}

export async function disableTwoFactor(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: false, twoFactorSecret: null, twoFactorBackupCodes: [] },
  });
}

/** Used at login time: tries the TOTP code first, then falls back to single-use backup codes
 * (the matched one is removed so it can't be replayed). Returns false for any bad or missing
 * secret/code rather than throwing, since a failed login attempt isn't an exceptional case. */
export async function verifyTwoFactorCode(userId: string, code: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { twoFactorSecret: true, twoFactorBackupCodes: true },
  });
  if (!user?.twoFactorSecret) return false;

  if (authenticator.check(code, user.twoFactorSecret)) {
    return true;
  }

  for (const hashedCode of user.twoFactorBackupCodes) {
    if (await compare(code, hashedCode)) {
      await prisma.user.update({
        where: { id: userId },
        data: { twoFactorBackupCodes: user.twoFactorBackupCodes.filter((c) => c !== hashedCode) },
      });
      return true;
    }
  }

  return false;
}

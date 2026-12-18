import jwt from "jsonwebtoken";

const USER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUserId(userId: unknown): userId is string {
  return (
    typeof userId === "string" &&
    USER_ID_PATTERN.test(userId)
  );
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.trim().length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }

  return secret;
}

export function validateJwtConfiguration(): void {
  getJwtSecret();
}

export function generateAccessToken(userId: string): string {
  if (!isValidUserId(userId)) {
    throw new Error("Invalid user identifier");
  }

  return jwt.sign(
    { sub: userId },
    getJwtSecret(),
    {
      expiresIn: "15m",
      algorithm: "HS256",
    },
  );
}

export function verifyAccessToken(token: string): string | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });

    if (
      typeof decoded === "object" &&
      decoded !== null &&
      isValidUserId(decoded.sub)
    ) {
      return decoded.sub;
    }

    return null;
  } catch {
    return null;
  }
}

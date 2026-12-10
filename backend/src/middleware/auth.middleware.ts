import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../utils/token";
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_COOKIE_OPTIONS,
} from "../config/auth";
import { prisma } from "../config/database";

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export async function authenticateToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_TOKEN_COOKIE];

    if (typeof token !== "string" || !token) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const userId = verifyAccessToken(token);

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token",
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      const { maxAge: _maxAge, ...clearOptions } =
        ACCESS_TOKEN_COOKIE_OPTIONS;

      res.clearCookie(ACCESS_TOKEN_COOKIE, clearOptions);

      res.status(401).json({
        success: false,
        message: "User account is unavailable",
      });
      return;
    }

    req.userId = user.id;
    next();
  } catch (error) {
    next(error);
  }
}

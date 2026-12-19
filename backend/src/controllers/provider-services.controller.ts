
import type { Response, NextFunction } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";

const querySchema = z.strictObject({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  isActive: z.enum(["true", "false"]).optional(),
});

function pagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

export async function listMyProviderServices(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = querySchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid provider service filters",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const provider = await prisma.provider.findUnique({
      where: {
        userId: req.userId!,
      },
      select: {
        id: true,
      },
    });

    if (!provider) {
      res.status(404).json({
        success: false,
        message: "Provider profile not found",
      });
      return;
    }

    const { page, limit, isActive } = parsed.data;

    const where: Prisma.ServiceWhereInput = {
      providerId: provider.id,
      ...(isActive !== undefined
        ? {
            isActive: isActive === "true",
          }
        : {}),
    };

    const [services, total] = await prisma.$transaction(
      [
        prisma.service.findMany({
          where,
          include: {
            packages: {
              orderBy: [
                { createdAt: "desc" },
                { id: "desc" },
              ],
            },
          },
          orderBy: [
            { createdAt: "desc" },
            { id: "desc" },
          ],
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.service.count({
          where,
        }),
      ],
      {
        isolationLevel: "RepeatableRead",
      },
    );

    res.status(200).json({
      success: true,
      data: {
        services,
        pagination: pagination(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

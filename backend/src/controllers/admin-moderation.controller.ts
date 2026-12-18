
import type { Request, Response, NextFunction } from "express";
import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database";
import { z } from "zod";

const paginationSchema = z.strictObject({
  page: z.string().regex(/^[1-9]\d*$/).optional().transform(Number).pipe(
    z.number().int().min(1).max(100000),
  ).optional(),
  limit: z.string().regex(/^[1-9]\d*$/).optional().transform(Number).pipe(
    z.number().int().min(1).max(50),
  ).optional(),
  isActive: z.enum(["true", "false"]).optional(),
});

const userPaginationSchema = z.strictObject({
  page: z.string().regex(/^[1-9]\d*$/).optional().transform(Number).pipe(
    z.number().int().min(1).max(100000),
  ).optional(),
  limit: z.string().regex(/^[1-9]\d*$/).optional().transform(Number).pipe(
    z.number().int().min(1).max(50),
  ).optional(),
  isActive: z.enum(["true", "false"]).optional(),
  role: z.enum(["CUSTOMER", "PROVIDER", "ADMIN"]).optional(),
  search: z.string().trim().min(1).max(150).optional(),
});

const venueParamsSchema = z.strictObject({
  venueId: z.uuid(),
});

const serviceParamsSchema = z.strictObject({
  serviceId: z.uuid(),
});

const userParamsSchema = z.strictObject({
  userId: z.uuid(),
});

const moderationBodySchema = z.strictObject({
  isActive: z.boolean(),
});

function parsePagination(query: Request["query"]) {
  const parsed = paginationSchema.safeParse(query);

  if (!parsed.success) {
    return null;
  }

  return {
    page: parsed.data.page ?? 1,
    limit: parsed.data.limit ?? 12,
    isActive:
      parsed.data.isActive === undefined
        ? undefined
        : parsed.data.isActive === "true",
  };
}

function pagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

export async function listAdminVenues(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = parsePagination(req.query);

    if (!filters) {
      res.status(400).json({
        success: false,
        message: "Invalid venue moderation filters",
      });
      return;
    }

    const where: Prisma.VenueWhereInput = {
      ...(filters.isActive !== undefined
        ? { isModerationActive: filters.isActive }
        : {}),
    };

    const [venues, total] = await prisma.$transaction(
      [
        prisma.venue.findMany({
          where,
          include: {
            provider: {
              select: {
                id: true,
                businessName: true,
                status: true,
              },
            },
          },
          orderBy: [
            { createdAt: "desc" },
            { id: "desc" },
          ],
          skip: (filters.page - 1) * filters.limit,
          take: filters.limit,
        }),
        prisma.venue.count({ where }),
      ],
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );

    res.status(200).json({
      success: true,
      data: {
        venues,
        pagination: pagination(filters.page, filters.limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function moderateVenue(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = venueParamsSchema.safeParse(req.params);
    const body = moderationBodySchema.safeParse(req.body);

    if (!params.success || !body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue identifier or moderation status",
      });
      return;
    }

    const venue = await prisma.venue.update({
      where: {
        id: params.data.venueId,
      },
      data: {
        isModerationActive: body.data.isActive,
      },
      include: {
        provider: {
          select: {
            id: true,
            businessName: true,
            status: true,
          },
        },
      },
    });

    res.status(200).json({
      success: true,
      message: body.data.isActive
        ? "Venue activated successfully"
        : "Venue deactivated successfully",
      data: { venue },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      res.status(404).json({
        success: false,
        message: "Venue not found",
      });
      return;
    }

    next(error);
  }
}

export async function listAdminServices(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = parsePagination(req.query);

    if (!filters) {
      res.status(400).json({
        success: false,
        message: "Invalid service moderation filters",
      });
      return;
    }

    const where: Prisma.ServiceWhereInput = {
      ...(filters.isActive !== undefined
        ? { isModerationActive: filters.isActive }
        : {}),
    };

    const [services, total] = await prisma.$transaction(
      [
        prisma.service.findMany({
          where,
          include: {
            provider: {
              select: {
                id: true,
                businessName: true,
                status: true,
              },
            },
          },
          orderBy: [
            { createdAt: "desc" },
            { id: "desc" },
          ],
          skip: (filters.page - 1) * filters.limit,
          take: filters.limit,
        }),
        prisma.service.count({ where }),
      ],
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );

    res.status(200).json({
      success: true,
      data: {
        services,
        pagination: pagination(filters.page, filters.limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function moderateService(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = serviceParamsSchema.safeParse(req.params);
    const body = moderationBodySchema.safeParse(req.body);

    if (!params.success || !body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service identifier or moderation status",
      });
      return;
    }

    const service = await prisma.service.update({
      where: {
        id: params.data.serviceId,
      },
      data: {
        isModerationActive: body.data.isActive,
      },
      include: {
        provider: {
          select: {
            id: true,
            businessName: true,
            status: true,
          },
        },
      },
    });

    res.status(200).json({
      success: true,
      message: body.data.isActive
        ? "Service activated successfully"
        : "Service deactivated successfully",
      data: { service },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      res.status(404).json({
        success: false,
        message: "Service not found",
      });
      return;
    }

    next(error);
  }
}

export async function listAdminUsers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = userPaginationSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid user management filters",
      });
      return;
    }

    const {
      page = 1,
      limit = 12,
      isActive,
      role,
      search,
    } = parsed.data;

    const where: Prisma.UserWhereInput = {
      ...(isActive !== undefined
        ? { isActive: isActive === "true" }
        : {}),
      ...(role ? { role } : {}),
      ...(search
        ? {
            OR: [
              {
                firstName: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                lastName: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                email: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                provider: {
                  is: {
                    businessName: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [users, total] = await prisma.$transaction(
      [
        prisma.user.findMany({
          where,
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
            provider: {
              select: {
                id: true,
                businessName: true,
                status: true,
              },
            },
          },
          orderBy: [
            { createdAt: "desc" },
            { id: "desc" },
          ],
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.user.count({ where }),
      ],
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );

    res.status(200).json({
      success: true,
      data: {
        users,
        pagination: pagination(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = userParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid user identifier",
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: {
        id: params.data.userId,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        provider: {
          select: {
            id: true,
            businessName: true,
            description: true,
            phone: true,
            address: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
}

export async function moderateUserStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = userParamsSchema.safeParse(req.params);
    const body = moderationBodySchema.safeParse(req.body);

    if (!params.success || !body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid user identifier or account status",
      });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: {
          id: params.data.userId,
        },
        select: {
          id: true,
          role: true,
        },
      });

      if (!existing) {
        return {
          status: "NOT_FOUND" as const,
        };
      }

      if (existing.role === "ADMIN") {
        return {
          status: "ADMIN_PROTECTED" as const,
        };
      }

      const updated = await tx.user.updateMany({
        where: {
          id: existing.id,
          role: {
            in: ["CUSTOMER", "PROVIDER"],
          },
        },
        data: {
          isActive: body.data.isActive,
        },
      });

      if (updated.count !== 1) {
        return {
          status: "CONFLICT" as const,
        };
      }

      const user = await tx.user.findUnique({
        where: {
          id: existing.id,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          provider: {
            select: {
              id: true,
              businessName: true,
              status: true,
            },
          },
        },
      });

      return {
        status: "UPDATED" as const,
        user,
      };
    });

    if (result.status === "NOT_FOUND") {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    if (result.status === "ADMIN_PROTECTED") {
      res.status(409).json({
        success: false,
        message: "Administrative accounts cannot be modified through this endpoint",
      });
      return;
    }

    if (result.status === "CONFLICT" || !result.user) {
      res.status(409).json({
        success: false,
        message: "User changed during the request. Please retry",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: body.data.isActive
        ? "User account activated successfully"
        : "User account deactivated successfully",
      data: {
        user: result.user,
      },
    });
  } catch (error) {
    next(error);
  }
}

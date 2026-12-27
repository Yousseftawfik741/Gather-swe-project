
import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import { Prisma } from "../generated/prisma/client";
import { z } from "zod";
import { prisma } from "../config/database";

const idSchema = z.uuid();

const listSchema = z.strictObject({
  page: z.string().regex(/^[1-9]\d*$/).optional(),
  limit: z.string().regex(/^[1-9]\d*$/).optional(),
  type: z.enum(["all", "venue", "service"]).optional(),
});

function parseFilters(query: AuthenticatedRequest["query"]) {
  const parsed = listSchema.safeParse(query);

  if (!parsed.success) {
    return null;
  }

  const page = Number(parsed.data.page ?? "1");
  const limit = Number(parsed.data.limit ?? "12");

  if (
    !Number.isSafeInteger(page) ||
    page > 100000 ||
    !Number.isSafeInteger(limit) ||
    limit > 50
  ) {
    return null;
  }

  return {
    page,
    limit,
    type: parsed.data.type ?? "all",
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

async function isVenueAvailable(venueId: string) {
  return prisma.venue.findFirst({
    where: {
      id: venueId,
      isActive: true,
      isModerationActive: true,
      provider: {
        is: {
          status: "APPROVED",
          user: {
            is: { isActive: true },
          },
        },
      },
    },
    select: { id: true },
  });
}

async function isServiceAvailable(serviceId: string) {
  return prisma.service.findFirst({
    where: {
      id: serviceId,
      isActive: true,
      isModerationActive: true,
      provider: {
        is: {
          status: "APPROVED",
          user: {
            is: { isActive: true },
          },
        },
      },
    },
    select: { id: true },
  });
}

export async function favoriteVenue(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const venueId = idSchema.safeParse(req.params.venueId);

    if (!venueId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue identifier",
      });
      return;
    }

    const venue = await isVenueAvailable(venueId.data);

    if (!venue) {
      res.status(404).json({
        success: false,
        message: "Available venue not found",
      });
      return;
    }

    const favorite = await prisma.favorite.upsert({
      where: {
        userId_venueId: {
          userId: req.userId,
          venueId: venueId.data,
        },
      },
      create: {
        userId: req.userId,
        venueId: venueId.data,
      },
      update: {},
    });

    res.status(200).json({
      success: true,
      message: "Venue added to favorites",
      data: { favorite },
    });
  } catch (error) {
    next(error);
  }
}

export async function unfavoriteVenue(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const venueId = idSchema.safeParse(req.params.venueId);

    if (!venueId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue identifier",
      });
      return;
    }

    await prisma.favorite.deleteMany({
      where: {
        userId: req.userId,
        venueId: venueId.data,
      },
    });

    res.status(200).json({
      success: true,
      message: "Venue removed from favorites",
    });
  } catch (error) {
    next(error);
  }
}

export async function favoriteService(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const serviceId = idSchema.safeParse(req.params.serviceId);

    if (!serviceId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service identifier",
      });
      return;
    }

    const service = await isServiceAvailable(serviceId.data);

    if (!service) {
      res.status(404).json({
        success: false,
        message: "Available service not found",
      });
      return;
    }

    const favorite = await prisma.favorite.upsert({
      where: {
        userId_serviceId: {
          userId: req.userId,
          serviceId: serviceId.data,
        },
      },
      create: {
        userId: req.userId,
        serviceId: serviceId.data,
      },
      update: {},
    });

    res.status(200).json({
      success: true,
      message: "Service added to favorites",
      data: { favorite },
    });
  } catch (error) {
    next(error);
  }
}

export async function unfavoriteService(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const serviceId = idSchema.safeParse(req.params.serviceId);

    if (!serviceId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service identifier",
      });
      return;
    }

    await prisma.favorite.deleteMany({
      where: {
        userId: req.userId,
        serviceId: serviceId.data,
      },
    });

    res.status(200).json({
      success: true,
      message: "Service removed from favorites",
    });
  } catch (error) {
    next(error);
  }
}

export async function listFavorites(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const filters = parseFilters(req.query);

    if (!filters) {
      res.status(400).json({
        success: false,
        message: "Invalid favorites filters",
      });
      return;
    }

    const where: Prisma.FavoriteWhereInput = {
      userId: req.userId,
      ...(filters.type === "venue"
        ? { venueId: { not: null } }
        : {}),
      ...(filters.type === "service"
        ? { serviceId: { not: null } }
        : {}),
      OR: [
        {
          venue: {
            is: {
              isActive: true,
              isModerationActive: true,
              provider: {
                is: {
                  status: "APPROVED",
                  user: { is: { isActive: true } },
                },
              },
            },
          },
        },
        {
          service: {
            is: {
              isActive: true,
              isModerationActive: true,
              provider: {
                is: {
                  status: "APPROVED",
                  user: { is: { isActive: true } },
                },
              },
            },
          },
        },
      ],
    };

    const [favorites, total] = await prisma.$transaction([
      prisma.favorite.findMany({
        where,
        include: {
          venue: {
            include: {
              images: {
                orderBy: [
                  { isPrimary: "desc" },
                  { sortOrder: "asc" },
                ],
              },
              provider: {
                select: {
                  id: true,
                  businessName: true,
                },
              },
            },
          },
          service: {
            include: {
              provider: {
                select: {
                  id: true,
                  businessName: true,
                },
              },
              packages: {
                where: { isActive: true, isModerationActive: true },
                orderBy: { createdAt: "asc" },
              },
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
      prisma.favorite.count({ where }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        favorites,
        pagination: pagination(
          filters.page,
          filters.limit,
          total,
        ),
      },
    });
  } catch (error) {
    next(error);
  }
}

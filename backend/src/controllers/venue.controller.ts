import { pendingApproval } from "../utils/listing-approval";
import type { Request, Response, NextFunction } from "express";
import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database";
import type { MarketplaceRequest } from "../middleware/marketplace.middleware";
import {
  createVenueSchema,
  updateVenueSchema,
  createVenueImageSchema,
  updateVenueImageSchema,
  listVenuesQuerySchema,
  venueParamsSchema,
  venueImageParamsSchema,
  type VenueSortOption,
} from "../validators/venue.validator";

const imageOrder: Prisma.VenueImageOrderByWithRelationInput[] = [
  { sortOrder: "asc" },
  { id: "asc" },
];

const venueSortOrders: Record<
  VenueSortOption,
  Prisma.VenueOrderByWithRelationInput[]
> = {
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  price_asc: [{ price: "asc" }, { id: "asc" }],
  price_desc: [{ price: "desc" }, { id: "asc" }],
  capacity_asc: [{ capacity: "asc" }, { id: "asc" }],
  capacity_desc: [{ capacity: "desc" }, { id: "asc" }],
  name_asc: [{ name: "asc" }, { id: "asc" }],
  name_desc: [{ name: "desc" }, { id: "asc" }],
};

function publicVenueWhere(): Prisma.VenueWhereInput {
  return {
    isActive: true,
    isModerationActive: true,
    provider: {
      status: "APPROVED",
      user: {
        isActive: true,
        role: "PROVIDER",
      },
    },
  };
}

function isRecordNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  );
}

function sendVenueNotFound(res: Response): void {
  res.status(404).json({
    success: false,
    message: "Venue not found",
  });
}

function sendImageNotFound(res: Response): void {
  res.status(404).json({
    success: false,
    message: "Venue image not found",
  });
}

async function lockOwnedVenue(
  tx: Prisma.TransactionClient,
  venueId: string,
  providerId: string,
  requireActive = false,
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id"
    FROM "Venue"
    WHERE "id" = ${venueId}::uuid
      AND "providerId" = ${providerId}::uuid
      AND (${requireActive} = false OR "isActive" = true)
    FOR UPDATE
  `;

  return rows.length === 1;
}

export async function listVenues(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listVenuesQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue filters",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const {
      page,
      limit,
      search,
      city,
      type,
      supportedEventType,
      minPrice,
      maxPrice,
      minCapacity,
      maxCapacity,
      sort,
    } = parsed.data;

    const where: Prisma.VenueWhereInput = {
      ...publicVenueWhere(),

      ...(city
        ? {
            city: {
              contains: city,
              mode: "insensitive",
            },
          }
        : {}),

      ...(type ? { type } : {}),

      ...(supportedEventType
        ? {
            supportedEventTypes: {
              has: supportedEventType,
            },
          }
        : {}),

      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            price: {
              ...(minPrice !== undefined ? { gte: minPrice } : {}),
              ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
            },
          }
        : {}),

      ...(minCapacity !== undefined || maxCapacity !== undefined
        ? {
            capacity: {
              ...(minCapacity !== undefined ? { gte: minCapacity } : {}),
              ...(maxCapacity !== undefined ? { lte: maxCapacity } : {}),
            },
          }
        : {}),

      ...(search
        ? {
            OR: [
              {
                name: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                description: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                city: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    };

    const [venues, total] = await prisma.$transaction(
      [
        prisma.venue.findMany({
          where,
          include: {
            images: {
              orderBy: imageOrder,
            },
            provider: {
              select: {
                id: true,
                businessName: true,
              },
            },
          },
          orderBy: venueSortOrders[sort],
          skip: (page - 1) * limit,
          take: limit,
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
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getVenueById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = venueParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue identifier",
      });
      return;
    }

    const venue = await prisma.venue.findFirst({
      where: {
        ...publicVenueWhere(),
        id: params.data.venueId,
      },
      include: {
        images: {
          orderBy: imageOrder,
        },
        provider: {
          select: {
            id: true,
            businessName: true,
            description: true,
            phone: true,
          },
        },
      },
    });

    if (!venue) {
      sendVenueNotFound(res);
      return;
    }

    res.status(200).json({
      success: true,
      data: { venue },
    });
  } catch (error) {
    next(error);
  }
}

export async function createVenue(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createVenueSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue data",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const venue = await prisma.venue.create({
      data: {
        ...parsed.data,
        ...pendingApproval,
        providerId: req.providerId!,
      },
    });

    res.status(201).json({
      success: true,
      message: "Venue submitted for approval",
      data: { venue },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateVenue(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = venueParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue identifier",
      });
      return;
    }

    const parsed = updateVenueSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Valid venue update data is required",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const venue = await prisma.venue.update({
      where: {
        id: params.data.venueId,
        providerId: req.providerId!,
      },
      data: { ...parsed.data, ...pendingApproval },
    });

    res.status(200).json({
      success: true,
      message: "Venue updated and submitted for approval",
      data: { venue },
    });
  } catch (error) {
    if (isRecordNotFound(error)) {
      sendVenueNotFound(res);
      return;
    }

    next(error);
  }
}

async function setVenueActiveStatus(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
  isActive: boolean,
): Promise<void> {
  try {
    const params = venueParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue identifier",
      });
      return;
    }

    const venue = await prisma.venue.update({
      where: {
        id: params.data.venueId,
        providerId: req.providerId!,
      },
      data: {
        isActive,
      },
    });

    res.status(200).json({
      success: true,
      message: isActive
        ? "Venue reactivated successfully"
        : "Venue deactivated successfully",
      data: { venue },
    });
  } catch (error) {
    if (isRecordNotFound(error)) {
      sendVenueNotFound(res);
      return;
    }

    next(error);
  }
}

export async function deactivateVenue(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await setVenueActiveStatus(req, res, next, false);
}

export async function reactivateVenue(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await setVenueActiveStatus(req, res, next, true);
}

export async function addVenueImage(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = venueParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue identifier",
      });
      return;
    }

    const parsed = createVenueImageSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue image data",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { venueId } = params.data;
    const data = parsed.data;

    const image = await prisma.$transaction(
      async (tx) => {
        const owned = await lockOwnedVenue(tx, venueId, req.providerId!, true);

        if (!owned) {
          return null;
        }

        if (data.isPrimary) {
          await tx.venueImage.updateMany({
            where: {
              venueId,
              isPrimary: true,
            },
            data: {
              isPrimary: false,
            },
          });
        }

        await tx.venue.update({ where: { id: venueId }, data: pendingApproval });
        return tx.venueImage.create({
          data: {
            ...data,
            venueId,
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );

    if (!image) {
      sendVenueNotFound(res);
      return;
    }

    res.status(201).json({
      success: true,
      message: "Venue image added successfully",
      data: { image },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateVenueImage(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = venueImageParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue or image identifier",
      });
      return;
    }

    const parsed = updateVenueImageSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue image update data",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { venueId, imageId } = params.data;
    const data = parsed.data;

    const image = await prisma.$transaction(
      async (tx) => {
        const owned = await lockOwnedVenue(tx, venueId, req.providerId!);

        if (!owned) {
          return null;
        }

        const existing = await tx.venueImage.findFirst({
          where: {
            id: imageId,
            venueId,
          },
        });

        if (!existing) {
          return null;
        }

        if (data.isPrimary === true) {
          await tx.venueImage.updateMany({
            where: {
              venueId,
              isPrimary: true,
              id: {
                not: imageId,
              },
            },
            data: {
              isPrimary: false,
            },
          });
        }

        await tx.venue.update({ where: { id: venueId }, data: pendingApproval });
        return tx.venueImage.update({
          where: {
            id: imageId,
            venueId,
          },
          data,
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );

    if (!image) {
      sendImageNotFound(res);
      return;
    }

    res.status(200).json({
      success: true,
      message: "Venue image updated and submitted for approval",
      data: { image },
    });
  } catch (error) {
    if (isRecordNotFound(error)) {
      sendImageNotFound(res);
      return;
    }

    next(error);
  }
}

export async function deleteVenueImage(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = venueImageParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue or image identifier",
      });
      return;
    }

    const { venueId, imageId } = params.data;

    const deleted = await prisma.$transaction(
      async (tx) => {
        const owned = await lockOwnedVenue(tx, venueId, req.providerId!);

        if (!owned) {
          return false;
        }

        const result = await tx.venueImage.deleteMany({
          where: {
            id: imageId,
            venueId,
          },
        });

        if (result.count === 1) await tx.venue.update({ where: { id: venueId }, data: pendingApproval });
        return result.count === 1;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );

    if (!deleted) {
      sendImageNotFound(res);
      return;
    }

    res.status(200).json({
      success: true,
      message: "Venue image deleted successfully",
    });
  } catch (error) {
    next(error);
  }
}

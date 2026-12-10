import type { Request, Response, NextFunction } from "express";
import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  createProviderSchema,
  updateProviderSchema,
  updateProviderStatusSchema,
  providerIdSchema,
  providerPaginationSchema,
  providerVenueQuerySchema,
  type ProviderStatus,
} from "../validators/provider.validator";

const allowedTransitions: Record<ProviderStatus, ProviderStatus[]> = {
  PENDING: ["APPROVED", "REJECTED"],
  APPROVED: ["SUSPENDED"],
  REJECTED: ["PENDING"],
  SUSPENDED: ["APPROVED"],
};

function hasErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function pagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

export async function createProviderProfile(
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

    const parsed = createProviderSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid provider data",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const userId = req.userId;

    const provider = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: {
          id: userId,
          role: "CUSTOMER",
          isActive: true,
        },
        data: {
          role: "PROVIDER",
        },
      });

      if (updated.count !== 1) {
        return null;
      }

      return tx.provider.create({
        data: {
          userId,
          ...parsed.data,
          status: "PENDING",
        },
      });
    });

    if (!provider) {
      const user = await prisma.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          isActive: true,
        },
      });

      if (!user || !user.isActive) {
        res.status(401).json({
          success: false,
          message: "User account is unavailable",
        });
        return;
      }

      res.status(409).json({
        success: false,
        message: "This account cannot create another provider profile",
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: "Provider profile submitted for approval",
      data: {
        provider,
      },
    });
  } catch (error) {
    if (hasErrorCode(error, "P2002")) {
      res.status(409).json({
        success: false,
        message: "Provider profile already exists",
      });
      return;
    }

    next(error);
  }
}

export async function getMyProviderProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const provider = await prisma.provider.findUnique({
      where: {
        userId: req.userId!,
      },
      include: {
        _count: {
          select: {
            venues: true,
            services: true,
          },
        },
      },
    });

    if (!provider) {
      res.status(404).json({
        success: false,
        message: "Provider profile not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        provider,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMyProviderProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateProviderSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Valid provider update data is required",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const provider = await prisma.provider.update({
      where: {
        userId: req.userId!,
      },
      data: parsed.data,
    });

    res.status(200).json({
      success: true,
      message: "Provider profile updated",
      data: {
        provider,
      },
    });
  } catch (error) {
    if (hasErrorCode(error, "P2025")) {
      res.status(404).json({
        success: false,
        message: "Provider profile not found",
      });
      return;
    }

    next(error);
  }
}

export async function listPendingProviders(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = providerPaginationSchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid pagination parameters",
      });
      return;
    }

    const { page, limit } = parsed.data;

    const where: Prisma.ProviderWhereInput = {
      status: "PENDING",
      user: {
        isActive: true,
        role: "PROVIDER",
      },
    };

    const [providers, total] = await prisma.$transaction(
      [
        prisma.provider.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: [
            {
              createdAt: "asc",
            },
            {
              id: "asc",
            },
          ],
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.provider.count({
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
        providers,
        pagination: pagination(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProviderStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = providerIdSchema.safeParse(req.params.providerId);

    const parsed = updateProviderStatusSchema.safeParse(req.body);

    if (!id.success || !parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid provider identifier or status",
      });
      return;
    }

    const existing = await prisma.provider.findUnique({
      where: {
        id: id.data,
      },
      include: {
        user: {
          select: {
            isActive: true,
            role: true,
          },
        },
      },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: "Provider not found",
      });
      return;
    }

    const targetStatus = parsed.data.status;

    if (
      targetStatus === "APPROVED" &&
      (!existing.user.isActive || existing.user.role !== "PROVIDER")
    ) {
      res.status(409).json({
        success: false,
        message: "An unavailable provider account cannot be approved",
      });
      return;
    }

    if (
      existing.status !== targetStatus &&
      !allowedTransitions[existing.status].includes(targetStatus)
    ) {
      res.status(409).json({
        success: false,
        message: "Invalid provider status transition",
      });
      return;
    }

    const provider = await prisma.provider.update({
      where: {
        id: existing.id,
        status: existing.status,
        ...(targetStatus === "APPROVED"
          ? {
              user: {
                isActive: true,
                role: "PROVIDER",
              },
            }
          : {}),
      },
      data: {
        status: targetStatus,
      },
    });

    res.status(200).json({
      success: true,
      message: "Provider status updated",
      data: {
        provider,
      },
    });
  } catch (error) {
    if (hasErrorCode(error, "P2025")) {
      res.status(409).json({
        success: false,
        message: "Provider changed during the request. Please retry",
      });
      return;
    }

    next(error);
  }
}

export async function getPublicProvider(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = providerIdSchema.safeParse(req.params.providerId);

    if (!id.success) {
      res.status(400).json({
        success: false,
        message: "Invalid provider identifier",
      });
      return;
    }

    const provider = await prisma.provider.findFirst({
      where: {
        id: id.data,
        status: "APPROVED",
        user: {
          isActive: true,
          role: "PROVIDER",
        },
      },
      select: {
        id: true,
        businessName: true,
        description: true,
        phone: true,
        address: true,
        createdAt: true,
        venues: {
          where: {
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            city: true,
            type: true,
            price: true,
            currency: true,
          },
        },
        services: {
          where: {
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            category: true,
            price: true,
            currency: true,
          },
        },
      },
    });

    if (!provider) {
      res.status(404).json({
        success: false,
        message: "Provider not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        provider,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getProviderDashboard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const provider = await prisma.provider.findUnique({
      where: {
        userId: req.userId!,
      },
    });

    if (!provider) {
      res.status(404).json({
        success: false,
        message: "Provider profile not found",
      });
      return;
    }

    const providerId = provider.id;

    const bookingWhere: Prisma.BookingWhereInput = {
      OR: [
        {
          venue: {
            providerId,
          },
        },
        {
          servicePackage: {
            service: {
              providerId,
            },
          },
        },
      ],
    };

    const [
      totalVenues,
      activeVenues,
      totalServices,
      activeServices,
      pendingBookings,
      confirmedBookings,
      rejectedBookings,
      cancellationRequestedBookings,
      cancelledBookings,
      completedBookings,
    ] = await prisma.$transaction(
      [
        prisma.venue.count({
          where: {
            providerId,
          },
        }),

        prisma.venue.count({
          where: {
            providerId,
            isActive: true,
          },
        }),

        prisma.service.count({
          where: {
            providerId,
          },
        }),

        prisma.service.count({
          where: {
            providerId,
            isActive: true,
          },
        }),

        prisma.booking.count({
          where: {
            ...bookingWhere,
            status: "PENDING",
          },
        }),

        prisma.booking.count({
          where: {
            ...bookingWhere,
            status: "CONFIRMED",
          },
        }),

        prisma.booking.count({
          where: {
            ...bookingWhere,
            status: "REJECTED",
          },
        }),

        prisma.booking.count({
          where: {
            ...bookingWhere,
            status: "CANCELLATION_REQUESTED",
          },
        }),

        prisma.booking.count({
          where: {
            ...bookingWhere,
            status: "CANCELLED",
          },
        }),

        prisma.booking.count({
          where: {
            ...bookingWhere,
            status: "COMPLETED",
          },
        }),
      ],
      {
        isolationLevel: "RepeatableRead",
      },
    );

    const totalBookings =
      pendingBookings +
      confirmedBookings +
      rejectedBookings +
      cancellationRequestedBookings +
      cancelledBookings +
      completedBookings;

    res.status(200).json({
      success: true,
      data: {
        provider,
        summary: {
          venues: {
            total: totalVenues,
            active: activeVenues,
            inactive: totalVenues - activeVenues,
          },
          services: {
            total: totalServices,
            active: activeServices,
            inactive: totalServices - activeServices,
          },
          bookings: {
            total: totalBookings,
            PENDING: pendingBookings,
            CONFIRMED: confirmedBookings,
            REJECTED: rejectedBookings,
            CANCELLATION_REQUESTED: cancellationRequestedBookings,
            CANCELLED: cancelledBookings,
            COMPLETED: completedBookings,
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listMyProviderVenues(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = providerVenueQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid provider venue filters",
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

    const where: Prisma.VenueWhereInput = {
      providerId: provider.id,
      ...(isActive !== undefined
        ? {
            isActive,
          }
        : {}),
    };

    const [venues, total] = await prisma.$transaction(
      [
        prisma.venue.findMany({
          where,
          include: {
            images: {
              orderBy: [
                {
                  sortOrder: "asc",
                },
                {
                  id: "asc",
                },
              ],
            },
          },
          orderBy: [
            {
              createdAt: "desc",
            },
            {
              id: "desc",
            },
          ],
          skip: (page - 1) * limit,
          take: limit,
        }),

        prisma.venue.count({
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
        venues,
        pagination: pagination(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

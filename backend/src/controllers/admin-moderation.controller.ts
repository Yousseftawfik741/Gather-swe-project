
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
  approvalStatus: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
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

const listingDecisionSchema = z.union([
  z.strictObject({ isActive: z.boolean() }),
  z.strictObject({ status: z.enum(["APPROVED", "REJECTED"]), reason: z.string().trim().min(1).max(500).optional(), updatedAt: z.iso.datetime().optional() }).refine(input => input.status !== "REJECTED" || !!input.reason, { message: "Rejection reason required" }),
]);

function listingDecision(input: z.infer<typeof listingDecisionSchema>) {
  const approved = "isActive" in input ? input.isActive : input.status === "APPROVED";
  return { approvalStatus: approved ? "APPROVED" as const : "REJECTED" as const, isModerationActive: approved, rejectionReason: approved ? null : ("reason" in input ? input.reason : undefined) ?? "Restricted by administrator" };
}

const moderationBodySchema = z.strictObject({
  isActive: z.boolean(),
});

function parsePagination(query: Request["query"]) {
  const parsed = paginationSchema.safeParse(query);

  if (!parsed.success) {
    return null;
  }

  return {
    approvalStatus: parsed.data.approvalStatus,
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
      ...(filters.approvalStatus ? { approvalStatus: filters.approvalStatus } : {}),
      ...(filters.isActive !== undefined
        ? { isModerationActive: filters.isActive }
        : {}),
    };

    const [venues, total] = await prisma.$transaction(
      [
        prisma.venue.findMany({
          where,
          include: {
            images: true,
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
    const body = listingDecisionSchema.safeParse(req.body);

    if (!params.success || !body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid venue identifier or moderation status",
      });
      return;
    }

    const decision = listingDecision(body.data);
    const venue = await prisma.$transaction(async tx => {
      const updated = await tx.venue.update({
        where: { id: params.data.venueId, ...("updatedAt" in body.data && body.data.updatedAt ? { updatedAt: new Date(body.data.updatedAt) } : {}) },
        data: decision,
        include: { provider: { select: { id: true, userId: true, businessName: true, status: true } } },
      });
      await tx.notification.create({ data: {
        userId: updated.provider.userId, type: "MODERATION_DECISION",
        title: "Venue review", message: `${updated.name}: ${decision.approvalStatus.toLowerCase()}.${decision.rejectionReason ? " " + decision.rejectionReason : ""}`,
      } });
      return updated;
    });

    res.status(200).json({
      success: true,
      message: decision.isModerationActive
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
      ...(filters.approvalStatus ? { approvalStatus: filters.approvalStatus } : {}),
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
    const body = listingDecisionSchema.safeParse(req.body);

    if (!params.success || !body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service identifier or moderation status",
      });
      return;
    }

    const decision = listingDecision(body.data);
    const service = await prisma.$transaction(async tx => {
      const updated = await tx.service.update({
        where: { id: params.data.serviceId, ...("updatedAt" in body.data && body.data.updatedAt ? { updatedAt: new Date(body.data.updatedAt) } : {}) },
        data: decision,
        include: { provider: { select: { id: true, userId: true, businessName: true, status: true } } },
      });
      await tx.notification.create({ data: {
        userId: updated.provider.userId, type: "MODERATION_DECISION",
        title: "Service review", message: `${updated.name}: ${decision.approvalStatus.toLowerCase()}.${decision.rejectionReason ? " " + decision.rejectionReason : ""}`,
      } });
      return updated;
    });

    res.status(200).json({
      success: true,
      message: decision.isModerationActive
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

export async function listAdminVenuePackages(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filters = parsePagination(req.query);
    if (!filters) { res.status(400).json({ success: false, message: "Invalid package filters" }); return; }
    const where: Prisma.VenuePackageWhereInput = {
      ...(filters.approvalStatus ? { approvalStatus: filters.approvalStatus } : {}),
      ...(filters.isActive !== undefined ? { isModerationActive: filters.isActive } : {}),
    };
    const [rows, total] = await prisma.$transaction([
      prisma.venuePackage.findMany({
        where, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (filters.page - 1) * filters.limit, take: filters.limit,
        include: { venue: { include: { provider: true } }, services: { include: { servicePackage: true } } },
      }),
      prisma.venuePackage.count({ where }),
    ]);
    res.json({ success: true, data: {
      "venue-packages": rows.map(row => ({ ...row, provider: row.venue.provider })),
      pagination: pagination(filters.page, filters.limit, total),
    } });
  } catch (error) { next(error); }
}

export async function moderateVenuePackage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const params = z.strictObject({ packageId: z.uuid() }).safeParse(req.params);
    const body = listingDecisionSchema.safeParse(req.body);
    if (!params.success || !body.success) { res.status(400).json({ success: false, message: "Invalid package decision" }); return; }
    const decision = listingDecision(body.data);
    const pkg = await prisma.$transaction(async tx => {
      const updated = await tx.venuePackage.update({
        where: { id: params.data.packageId, ...("updatedAt" in body.data && body.data.updatedAt ? { updatedAt: new Date(body.data.updatedAt) } : {}) },
        data: decision, include: { venue: { include: { provider: true } } },
      });
      await tx.notification.create({ data: {
        userId: updated.venue.provider.userId, type: "MODERATION_DECISION",
        title: "Package review", message: `${updated.name}: ${decision.approvalStatus.toLowerCase()}.${decision.rejectionReason ? " " + decision.rejectionReason : ""}`,
      } });
      return updated;
    });
    res.json({ success: true, data: { package: { ...pkg, provider: pkg.venue.provider } } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      res.status(404).json({ success: false, message: "Package not found or changed; refresh before reviewing" }); return;
    }
    next(error);
  }
}

export async function listAdminServicePackages(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filters = parsePagination(req.query);
    if (!filters) { res.status(400).json({ success: false, message: "Invalid package filters" }); return; }
    const where: Prisma.ServicePackageWhereInput = {
      ...(filters.approvalStatus ? { approvalStatus: filters.approvalStatus } : {}),
      ...(filters.isActive !== undefined ? { isModerationActive: filters.isActive } : {}),
    };
    const [rows, total] = await prisma.$transaction([
      prisma.servicePackage.findMany({
        where, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (filters.page - 1) * filters.limit, take: filters.limit,
        include: { service: { include: { provider: true } } },
      }),
      prisma.servicePackage.count({ where }),
    ]);
    res.json({ success: true, data: {
      "service-packages": rows.map(row => ({ ...row, provider: row.service.provider })),
      pagination: pagination(filters.page, filters.limit, total),
    } });
  } catch (error) { next(error); }
}

export async function moderateServicePackage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const params = z.strictObject({ packageId: z.uuid() }).safeParse(req.params);
    const body = listingDecisionSchema.safeParse(req.body);
    if (!params.success || !body.success) { res.status(400).json({ success: false, message: "Invalid package decision" }); return; }
    const decision = listingDecision(body.data);
    const pkg = await prisma.$transaction(async tx => {
      const updated = await tx.servicePackage.update({
        where: { id: params.data.packageId, ...("updatedAt" in body.data && body.data.updatedAt ? { updatedAt: new Date(body.data.updatedAt) } : {}) },
        data: decision, include: { service: { include: { provider: true } } },
      });
      await tx.notification.create({ data: {
        userId: updated.service.provider.userId, type: "MODERATION_DECISION",
        title: "Package review", message: `${updated.name}: ${decision.approvalStatus.toLowerCase()}.${decision.rejectionReason ? " " + decision.rejectionReason : ""}`,
      } });
      return updated;
    });
    res.json({ success: true, data: { package: { ...pkg, provider: pkg.service.provider } } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      res.status(404).json({ success: false, message: "Package not found or changed; refresh before reviewing" }); return;
    }
    next(error);
  }
}

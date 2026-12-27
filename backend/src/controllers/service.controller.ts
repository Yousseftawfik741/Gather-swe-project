import { pendingApproval } from "../utils/listing-approval";

import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import type { MarketplaceRequest } from "../middleware/marketplace.middleware";
import {
  createServiceSchema,
  updateServiceSchema,
  serviceParamsSchema,
  supportedEventTypesUpdateSchema,
} from "../validators/service.validator";

const serviceQuerySchema = z.strictObject({
  eventType: z.enum([
    "WEDDING",
    "BIRTHDAY",
    "ENGAGEMENT",
    "BUSINESS",
    "CONFERENCE",
    "GRADUATION",
    "OTHER",
  ]).optional(),
});

const serviceStatusSchema = z.strictObject({
  isActive: z.boolean(),
});

export async function createService(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = createServiceSchema.safeParse(req.body);

    if (!body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service data",
        errors: body.error.flatten().fieldErrors,
      });
      return;
    }

    const service = await prisma.service.create({
      data: {
        ...body.data,
        ...pendingApproval,
        providerId: req.providerId!,
      },
      include: {
        packages: true,
      },
    });

    res.status(201).json({
      success: true,
      message: "Service submitted for approval",
      data: { service },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateService(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = serviceParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service identifier",
      });
      return;
    }

    const body = updateServiceSchema.safeParse(req.body);

    if (!body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service data",
        errors: body.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await prisma.service.updateMany({
      where: {
        id: params.data.serviceId,
        providerId: req.providerId!,
      },
      data: { ...body.data, ...pendingApproval },
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        message: "Service not found",
      });
      return;
    }

    const service = await prisma.service.findUnique({
      where: {
        id: params.data.serviceId,
      },
      include: {
        packages: true,
      },
    });

    res.status(200).json({
      success: true,
      message: "Service updated and submitted for approval",
      data: { service },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateServiceStatus(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = serviceParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service identifier",
      });
      return;
    }

    const body = serviceStatusSchema.safeParse(req.body);

    if (!body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service status",
        errors: body.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await prisma.service.updateMany({
      where: {
        id: params.data.serviceId,
        providerId: req.providerId!,
      },
      data: {
        isActive: body.data.isActive,
      },
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        message: "Service not found",
      });
      return;
    }

    const service = await prisma.service.findUnique({
      where: {
        id: params.data.serviceId,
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
    next(error);
  }
}

export async function updateServiceEventTypes(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = serviceParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service identifier",
      });
      return;
    }

    const body = supportedEventTypesUpdateSchema.safeParse(req.body);

    if (!body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service event types",
        errors: body.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await prisma.service.updateMany({
      where: {
        id: params.data.serviceId,
        providerId: req.providerId!,
      },
      data: {
        supportedEventTypes: body.data.supportedEventTypes,
        ...pendingApproval,
      },
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        message: "Service not found",
      });
      return;
    }

    const service = await prisma.service.findUnique({
      where: {
        id: params.data.serviceId,
      },
    });

    res.status(200).json({
      success: true,
      message: "Service event types updated and submitted for approval",
      data: { service },
    });
  } catch (error) {
    next(error);
  }
}

export async function listServices(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = serviceQuerySchema.safeParse(req.query);

    if (!query.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service filters",
        errors: query.error.flatten().fieldErrors,
      });
      return;
    }

    const services = await prisma.service.findMany({
      where: {
        isActive: true,
        isModerationActive: true,
        provider: {
          status: "APPROVED",
          user: {
            isActive: true,
            role: "PROVIDER",
          },
        },
        ...(query.data.eventType
          ? {
              supportedEventTypes: {
                has: query.data.eventType,
              },
            }
          : {}),
      },
      include: {
        packages: {
          where: {
            isActive: true,
            isModerationActive: true,
          },
        },
        provider: {
          select: {
            id: true,
            businessName: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.status(200).json({
      success: true,
      data: { services },
    });
  } catch (error) {
    next(error);
  }
}

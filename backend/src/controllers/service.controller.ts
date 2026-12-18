
import type { Request, Response, NextFunction } from "express";
import { prisma } from "../config/database";
import type { MarketplaceRequest } from "../middleware/marketplace.middleware";
import { supportedEventTypesSchema } from "../validators/service.validator";
import { z } from "zod";

const serviceParamsSchema = z.strictObject({
  serviceId: z.string().uuid(),
});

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

    const body = z.strictObject({
      supportedEventTypes: supportedEventTypesSchema,
    }).safeParse(req.body);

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
      message: "Service event types updated successfully",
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

import { pendingApproval } from "../utils/listing-approval";

import type { Response, NextFunction } from "express";
import { prisma } from "../config/database";
import type { MarketplaceRequest } from "../middleware/marketplace.middleware";
import {
  createServicePackageSchema,
  updateServicePackageSchema,
  serviceParamsSchema,
  servicePackageParamsSchema,
} from "../validators/service.validator";

export async function listServicePackages(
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

    const service = await prisma.service.findFirst({
      where: {
        id: params.data.serviceId,
        providerId: req.providerId!,
      },
      select: {
        id: true,
      },
    });

    if (!service) {
      res.status(404).json({
        success: false,
        message: "Service not found",
      });
      return;
    }

    const packages = await prisma.servicePackage.findMany({
      where: {
        serviceId: service.id,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.status(200).json({
      success: true,
      data: { packages },
    });
  } catch (error) {
    next(error);
  }
}

export async function createServicePackage(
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

    const body = createServicePackageSchema.safeParse(req.body);

    if (!body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid package data",
        errors: body.error.flatten().fieldErrors,
      });
      return;
    }

    const service = await prisma.service.findFirst({
      where: {
        id: params.data.serviceId,
        providerId: req.providerId!,
      },
      select: {
        id: true,
      },
    });

    if (!service) {
      res.status(404).json({
        success: false,
        message: "Service not found",
      });
      return;
    }

    const servicePackage = await prisma.servicePackage.create({
      data: {
        ...body.data,
        ...pendingApproval,
        serviceId: service.id,
      },
    });

    res.status(201).json({
      success: true,
      message: "Service package submitted for approval",
      data: { package: servicePackage },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateServicePackage(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = servicePackageParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service or package identifier",
      });
      return;
    }

    const body = updateServicePackageSchema.safeParse(req.body);

    if (!body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid package data",
        errors: body.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await prisma.servicePackage.updateMany({
      where: {
        id: params.data.packageId,
        serviceId: params.data.serviceId,
        service: {
          providerId: req.providerId!,
        },
      },
      data: { ...body.data, ...pendingApproval },
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        message: "Service package not found",
      });
      return;
    }

    const servicePackage = await prisma.servicePackage.findUnique({
      where: {
        id: params.data.packageId,
      },
    });

    res.status(200).json({
      success: true,
      message: "Service package updated and submitted for approval",
      data: { package: servicePackage },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateServicePackageStatus(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const params = servicePackageParamsSchema.safeParse(req.params);

    if (!params.success) {
      res.status(400).json({
        success: false,
        message: "Invalid service or package identifier",
      });
      return;
    }

    const body = await import("zod").then(({ z }) =>
      z.strictObject({
        isActive: z.boolean(),
      }).safeParse(req.body),
    );

    if (!body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid package status",
        errors: body.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await prisma.servicePackage.updateMany({
      where: {
        id: params.data.packageId,
        serviceId: params.data.serviceId,
        service: {
          providerId: req.providerId!,
        },
      },
      data: {
        isActive: body.data.isActive,
      },
    });

    if (result.count === 0) {
      res.status(404).json({
        success: false,
        message: "Service package not found",
      });
      return;
    }

    const servicePackage = await prisma.servicePackage.findUnique({
      where: {
        id: params.data.packageId,
      },
    });

    res.status(200).json({
      success: true,
      message: body.data.isActive
        ? "Service package activated successfully"
        : "Service package deactivated successfully",
      data: { package: servicePackage },
    });
  } catch (error) {
    next(error);
  }
}

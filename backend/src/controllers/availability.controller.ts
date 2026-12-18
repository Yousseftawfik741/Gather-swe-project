import type { Request, Response, NextFunction } from "express";

import type { MarketplaceRequest } from "../middleware/marketplace.middleware";

import {
  availabilityIdSchema,
  availabilityQuerySchema,
  updateWeeklyAvailabilitySchema,
  availabilityExceptionSchema,
} from "../validators/availability.validator";

import {
  AvailabilityServiceError,
  getResourceAvailableIntervals,
  type AvailabilityResource,
} from "../services/availability.service";

import {
  getProviderAvailability,
  updateWeeklyAvailability,
  createAvailabilityException,
  updateAvailabilityException,
  removeAvailabilityException,
} from "../services/availability-management.service";

function handleError(error: unknown, res: Response, next: NextFunction) {
  if (error instanceof AvailabilityServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  return next(error);
}

export function createAvailabilityController(resource: AvailabilityResource) {
  function getResourceId(req: Request): string {
    const value =
      resource === "venue" ? req.params.venueId : req.params.serviceId;

    const parsed = availabilityIdSchema.safeParse(value);

    if (!parsed.success) {
      throw new AvailabilityServiceError("Invalid resource ID", 400);
    }

    return parsed.data;
  }

  function getProviderId(req: Request): string {
    const providerId = (req as MarketplaceRequest).providerId;

    if (!providerId) {
      throw new AvailabilityServiceError(
        "Provider authorization required",
        403,
      );
    }

    return providerId;
  }

  function getExceptionId(req: Request): string {
    const parsed = availabilityIdSchema.safeParse(req.params.exceptionId);

    if (!parsed.success) {
      throw new AvailabilityServiceError("Invalid exception ID", 400);
    }

    return parsed.data;
  }

  return {
    async getPublicAvailability(
      req: Request,
      res: Response,
      next: NextFunction,
    ) {
      try {
        const resourceId = getResourceId(req);

        const parsed = availabilityQuerySchema.safeParse(req.query);

        if (!parsed.success) {
          return res.status(400).json({
            success: false,
            message: "Invalid availability query",
            errors: parsed.error.issues,
          });
        }

        const data = await getResourceAvailableIntervals(
          resource,
          resourceId,
          {
            startAt: new Date(parsed.data.startAt),
            endAt: new Date(parsed.data.endAt),
          },
          parsed.data.servicePackageId,
        );

        return res.status(200).json({
          success: true,
          data,
        });
      } catch (error) {
        return handleError(error, res, next);
      }
    },

    async getProviderSchedule(req: Request, res: Response, next: NextFunction) {
      try {
        const data = await getProviderAvailability(
          resource,
          getResourceId(req),
          getProviderId(req),
        );

        return res.status(200).json({
          success: true,
          data,
        });
      } catch (error) {
        return handleError(error, res, next);
      }
    },

    async updateSchedule(req: Request, res: Response, next: NextFunction) {
      try {
        const parsed = updateWeeklyAvailabilitySchema.safeParse(req.body);

        if (!parsed.success) {
          return res.status(400).json({
            success: false,
            message: "Invalid weekly availability",
            errors: parsed.error.issues,
          });
        }

        const data = await updateWeeklyAvailability(
          resource,
          getResourceId(req),
          getProviderId(req),
          parsed.data,
        );

        return res.status(200).json({
          success: true,
          data,
        });
      } catch (error) {
        return handleError(error, res, next);
      }
    },

    async createException(req: Request, res: Response, next: NextFunction) {
      try {
        const parsed = availabilityExceptionSchema.safeParse(req.body);

        if (!parsed.success) {
          return res.status(400).json({
            success: false,
            message: "Invalid availability exception",
            errors: parsed.error.issues,
          });
        }

        const data = await createAvailabilityException(
          resource,
          getResourceId(req),
          getProviderId(req),
          parsed.data,
        );

        return res.status(201).json({
          success: true,
          data,
        });
      } catch (error) {
        return handleError(error, res, next);
      }
    },

    async updateException(req: Request, res: Response, next: NextFunction) {
      try {
        const parsed = availabilityExceptionSchema.safeParse(req.body);

        if (!parsed.success) {
          return res.status(400).json({
            success: false,
            message: "Invalid availability exception",
            errors: parsed.error.issues,
          });
        }

        const data = await updateAvailabilityException(
          resource,
          getResourceId(req),
          getProviderId(req),
          getExceptionId(req),
          parsed.data,
        );

        return res.status(200).json({
          success: true,
          data,
        });
      } catch (error) {
        return handleError(error, res, next);
      }
    },

    async removeException(req: Request, res: Response, next: NextFunction) {
      try {
        const data = await removeAvailabilityException(
          resource,
          getResourceId(req),
          getProviderId(req),
          getExceptionId(req),
        );

        return res.status(200).json({
          success: true,
          data,
        });
      } catch (error) {
        return handleError(error, res, next);
      }
    },
  };
}

export const venueAvailabilityController =
  createAvailabilityController("venue");

export const serviceAvailabilityController =
  createAvailabilityController("service");

import type { Request, Response, RequestHandler } from "express";
import { ZodError } from "zod";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  venuePackageIdSchema,
  createVenuePackageSchema,
  updateVenuePackageSchema
} from "../validators/venue-package.validator";
import {
  listVenuePackages,
  listOwnedVenuePackages,
  createVenuePackage,
  updateVenuePackage,
  VenuePackageServiceError
} from "../services/venue-package.service";

function endpoint(
  action: (req: Request, res: Response) => Promise<void>
): RequestHandler {
  return async (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      await action(req, res);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ success: false, message: "Invalid venue package request", errors: error.flatten() });
        return;
      }
      if (error instanceof VenuePackageServiceError) {
        res.status(error.statusCode).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  };
}

function getUserId(req: Request): string {
  const parsed = venuePackageIdSchema.safeParse((req as AuthenticatedRequest).userId);
  if (!parsed.success) throw new VenuePackageServiceError("Authentication required", 401);
  return parsed.data;
}

export const listPackages = endpoint(async (req, res) => {
  const venueId = venuePackageIdSchema.parse(req.params.venueId);
  const data = await listVenuePackages(venueId);
  res.status(200).json({ success: true, message: "Venue packages retrieved successfully", data });
});

export const createPackage = endpoint(async (req, res) => {
  const venueId = venuePackageIdSchema.parse(req.params.venueId);
  const input = createVenuePackageSchema.parse(req.body);
  const data = await createVenuePackage(venueId, getUserId(req), input);
  res.status(201).json({ success: true, message: "Venue package created successfully", data });
});

export const updatePackage = endpoint(async (req, res) => {
  const venueId = venuePackageIdSchema.parse(req.params.venueId);
  const packageId = venuePackageIdSchema.parse(req.params.packageId);
  const input = updateVenuePackageSchema.parse(req.body);
  const data = await updateVenuePackage(venueId, packageId, getUserId(req), input);
  res.status(200).json({ success: true, message: "Venue package updated successfully", data });
});

export const listOwnedPackages = endpoint(async (req, res) => {
  const venueId = venuePackageIdSchema.parse(req.params.venueId);
  const data = await listOwnedVenuePackages(venueId, getUserId(req));
  res.status(200).json({ success: true, message: "Owned venue packages retrieved successfully", data });
});

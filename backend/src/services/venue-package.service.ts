import { pendingApproval } from "../utils/listing-approval";
import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";
import type {
  CreateVenuePackageInput,
  UpdateVenuePackageInput
} from "../validators/venue-package.validator";

export class VenuePackageServiceError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "VenuePackageServiceError";
  }
}

async function transaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: "Serializable"
      });
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error
        ? error.code : undefined;
      if (code === "P2002") {
        throw new VenuePackageServiceError("Package resource conflict", 409);
      }
      const conflict = code === "P2034" || (
        error instanceof Error &&
        error.name === "DriverAdapterError" &&
        error.message === "TransactionWriteConflict"
      );
      if (!conflict) throw error;
      if (attempt === 5) break;
      await new Promise(resolve => setTimeout(resolve, attempt * 50));
    }
  }
  throw new VenuePackageServiceError("Concurrent package update. Please retry", 409);
}

const packageInclude = {
  services: {
    orderBy: { servicePackageId: "asc" },
    include: {
      servicePackage: {
        select: {
          id: true,
          serviceId: true,
          name: true,
          description: true,
          price: true,
          currency: true,
          durationMinutes: true,
          isActive: true,
          isModerationActive: true,
          service: {
            select: {
              id: true,
              name: true,
              category: true,
              isActive: true,
              isModerationActive: true,
              providerId: true,
              supportedEventTypes: true
            }
          }
        }
      }
    }
  }
} satisfies Prisma.VenuePackageInclude;

type PackageWithServices = Prisma.VenuePackageGetPayload<{
  include: typeof packageInclude
}>;

function serializePackage(pkg: PackageWithServices) {
  return {
    ...pkg,
    price: pkg.price.toFixed(2),
    services: pkg.services.map(inclusion => ({
      ...inclusion,
      servicePackage: {
        ...inclusion.servicePackage,
        price: inclusion.servicePackage.price.toFixed(2),
        service: {
          id: inclusion.servicePackage.service.id,
          name: inclusion.servicePackage.service.name,
          category: inclusion.servicePackage.service.category,
          isActive: inclusion.servicePackage.service.isActive,
          providerId: inclusion.servicePackage.service.providerId,
          supportedEventTypes: inclusion.servicePackage.service.supportedEventTypes
        }
      }
    }))
  };
}

type VenueContext = { id: string; providerId: string; currency: string; isActive: boolean; isModerationActive: boolean; approvalStatus: "PENDING" | "APPROVED" | "REJECTED" };

async function requireOwnedVenue(
  tx: Prisma.TransactionClient,
  venueId: string,
  userId: string
): Promise<VenueContext> {
  const venue = await tx.venue.findFirst({
    where: {
      id: venueId,
      provider: {
        userId,
        status: "APPROVED",
        user: { isActive: true, role: "PROVIDER" }
      }
    },
    select: { id: true, providerId: true, currency: true, isActive: true, isModerationActive: true, approvalStatus: true }
  });
  if (!venue) throw new VenuePackageServiceError("Venue not found", 404);
  return venue;
}

async function validateInclusions(
  tx: Prisma.TransactionClient,
  venue: VenueContext,
  servicePackageIds: string[]
): Promise<void> {
  if (servicePackageIds.length > 50 ||
      new Set(servicePackageIds).size !== servicePackageIds.length) {
    throw new VenuePackageServiceError("Provide at most 50 unique service packages", 400);
  }
  const packages = await tx.servicePackage.findMany({
    where: { id: { in: servicePackageIds } },
    select: {
      id: true, serviceId: true, currency: true, durationMinutes: true, isActive: true, isModerationActive: true, approvalStatus: true,
      service: { select: { providerId: true, isActive: true, isModerationActive: true, approvalStatus: true } }
    }
  });
  if (packages.length !== servicePackageIds.length || packages.some(pkg =>
    !pkg.isActive || !pkg.service.isActive ||
    (!pkg.isModerationActive && pkg.approvalStatus !== "PENDING") ||
    (!pkg.service.isModerationActive && pkg.service.approvalStatus !== "PENDING") ||
    pkg.service.providerId !== venue.providerId
  )) {
    throw new VenuePackageServiceError("Included service package is unavailable or not owned by this provider", 409);
  }
  if (packages.some(pkg => pkg.currency !== venue.currency)) {
    throw new VenuePackageServiceError("Included service package currency must match the venue currency", 409);
  }
  if (packages.some(pkg => (pkg.durationMinutes ?? 120) <= 0)) {
    throw new VenuePackageServiceError("Included service package has an invalid duration", 409);
  }
  if (new Set(packages.map(pkg => pkg.serviceId)).size !== packages.length) {
    throw new VenuePackageServiceError("Only one package per included service is allowed", 409);
  }
}

export async function listVenuePackages(venueId: string) {
  return transaction(async tx => {
    const venue = await tx.venue.findFirst({
      where: {
        id: venueId,
        isActive: true,
        isModerationActive: true,
        provider: { status: "APPROVED", user: { isActive: true, role: "PROVIDER" } }
      },
      select: { id: true, providerId: true, currency: true, isActive: true, isModerationActive: true, approvalStatus: true }
    });
    if (!venue) throw new VenuePackageServiceError("Venue not found", 404);
    const packages = await tx.venuePackage.findMany({
      where: { venueId, isActive: true, isModerationActive: true, currency: venue.currency },
      include: packageInclude,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }]
    });
    return packages.filter(pkg => {
      const included = pkg.services.map(item => item.servicePackage);
      return included.every(item =>
        item.isActive && item.isModerationActive && item.service.isActive && item.service.isModerationActive &&
        item.service.providerId === venue.providerId &&
        item.currency === venue.currency && (item.durationMinutes ?? 120) > 0
      ) && new Set(included.map(item => item.serviceId)).size === included.length;
    }).map(serializePackage);
  });
}

export async function listOwnedVenuePackages(venueId: string, userId: string) {
  return transaction(async tx => {
    await requireOwnedVenue(tx, venueId, userId);
    const packages = await tx.venuePackage.findMany({
      where: { venueId }, include: packageInclude,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }]
    });
    return packages.map(serializePackage);
  });
}

export async function createVenuePackage(
  venueId: string,
  userId: string,
  input: CreateVenuePackageInput
) {
  return transaction(async tx => {
    const venue = await requireOwnedVenue(tx, venueId, userId);
    if (!venue.isActive) throw new VenuePackageServiceError("Venue is inactive", 409);
    if (!venue.isModerationActive && venue.approvalStatus !== "PENDING") throw new VenuePackageServiceError("Venue is moderated", 409);
    await validateInclusions(tx, venue, input.servicePackageIds);
    const pkg = await tx.venuePackage.create({
      data: {
        ...pendingApproval,
        venueId,
        name: input.name,
        description: input.description ?? null,
        price: input.price,
        currency: venue.currency,
        services: { create: input.servicePackageIds.map(servicePackageId => ({ servicePackageId })) }
      },
      include: packageInclude
    });
    return serializePackage(pkg);
  });
}

export async function updateVenuePackage(
  venueId: string,
  packageId: string,
  userId: string,
  input: UpdateVenuePackageInput
) {
  return transaction(async tx => {
    const venue = await requireOwnedVenue(tx, venueId, userId);
    const existing = await tx.venuePackage.findFirst({
      where: { id: packageId, venueId },
      include: { services: { select: { servicePackageId: true } } }
    });
    if (!existing) throw new VenuePackageServiceError("Venue package not found", 404);
    const active = input.isActive ?? existing.isActive;
    if (active && !venue.isActive) throw new VenuePackageServiceError("Venue is inactive", 409);
    if (active && !venue.isModerationActive && venue.approvalStatus !== "PENDING") throw new VenuePackageServiceError("Venue is moderated", 409);
    if (active && existing.currency !== venue.currency) {
      throw new VenuePackageServiceError("Package currency no longer matches the venue currency", 409);
    }
    const previousIds = existing.services.map(item => item.servicePackageId);
    const desiredIds = input.servicePackageIds ?? previousIds;
    if (active || input.servicePackageIds !== undefined) {
      await validateInclusions(tx, venue, desiredIds);
    }
    if (input.servicePackageIds !== undefined) {
      const removed = previousIds.filter(id => !desiredIds.includes(id));
      const added = desiredIds.filter(id => !previousIds.includes(id));
      if (removed.length) {
        await tx.venuePackageService.deleteMany({
          where: { venuePackageId: packageId, servicePackageId: { in: removed } }
        });
      }
      if (added.length) {
        await tx.venuePackageService.createMany({
          data: added.map(servicePackageId => ({ venuePackageId: packageId, servicePackageId }))
        });
      }
    }
    const pkg = await tx.venuePackage.update({
      where: { id: packageId },
      data: {
        ...(Object.keys(input).some(key => key !== "isActive") ? pendingApproval : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedAt: new Date()
      },
      include: packageInclude
    });
    return serializePackage(pkg);
  });
}

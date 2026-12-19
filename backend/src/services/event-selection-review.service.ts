import { createHash } from "node:crypto";
import { Prisma } from "../generated/prisma/client";
import {
  EventSelectionServiceError,
  withSelectionTransaction,
  getSelectionParent,
  selectionParentFilter,
  resolveSelectionResource
} from "./event-selection.service";
import type {
  SelectionParentKind
} from "./event-selection.service";

export async function buildEventSelectionReview(
  tx: Prisma.TransactionClient,
  kind: SelectionParentKind,
  parentId: string,
  ownerId: string,
  selectionIds?: string[]
) {
  const parent = await getSelectionParent(
    tx,
    kind,
    parentId,
    ownerId
  );

  const details = kind === "event"
    ? await tx.event.findUniqueOrThrow({
        where: { id: parentId },
        select: {
          endDate: true,
          timeZone: true
        }
      })
    : await tx.eventDraft.findUniqueOrThrow({
        where: { id: parentId },
        select: {
          endDate: true,
          timeZone: true
        }
      });

  if (
    selectionIds &&
    (
      selectionIds.length === 0 ||
      selectionIds.length > 50 ||
      new Set(selectionIds).size !== selectionIds.length
    )
  ) {
    throw new EventSelectionServiceError(
      "Provide between 1 and 50 unique selection IDs",
      400
    );
  }

  const selections = await tx.eventSelection.findMany({
    where: {
      ...selectionParentFilter(kind, parentId),
      status: "SELECTED",
      supersededAt: null,
      ...(selectionIds
        ? { id: { in: selectionIds } }
        : {})
    },
    orderBy: {
      id: "asc"
    }
  });

  if (
    selectionIds &&
    selections.length !== selectionIds.length
  ) {
    throw new EventSelectionServiceError(
      "One or more selections are unavailable",
      409
    );
  }

  const venueEnd = parent.startDate
    ? details.endDate ??
      new Date(parent.startDate.getTime() + 4 * 60 * 60 * 1000)
    : null;

  const warnings: string[] = [];

  if (!selections.length) {
    warnings.push("No resources have been selected");
  }

  if (!parent.type) {
    warnings.push("Event type is required");
  }

  if (!parent.startDate) {
    warnings.push("Event start date is required");
  }

  if (!details.timeZone) {
    warnings.push("Event time zone is required");
  }

  let selectedVenueCount = 0;
  let estimatedTotal = new Prisma.Decimal(0);
  let currentTotal = new Prisma.Decimal(0);

  const items = [];

  for (const selection of selections) {
    const resolved = await resolveSelectionResource(
      tx,
      parent,
      selection
    );

    const priceChanged = !selection.estimatedPrice.equals(
      resolved.price
    );

    estimatedTotal = estimatedTotal.plus(
      selection.estimatedPrice
    );

    currentTotal = currentTotal.plus(resolved.price);

    const resource = resolved.resource;

    const isVenueSelection = Boolean(
      resource.venueId || resource.venuePackageId
    );

    const scheduledAt = selection.scheduledAt;

    if (isVenueSelection) {
      selectedVenueCount++;
    }

    if (!scheduledAt) {
      warnings.push(
        `Selection ${selection.id} requires a schedule`
      );
    }

    if (
      isVenueSelection &&
      scheduledAt &&
      parent.startDate &&
      scheduledAt.getTime() !== parent.startDate.getTime()
    ) {
      warnings.push(
        `Selection ${selection.id} must use the event start date`
      );
    }

    let resourceName = "";

    let directService: {
      serviceId: string;
      serviceName: string;
      durationMinutes: number;
      startAt: string | null;
      endAt: string | null;
    } | null = null;

    const includedServices: Array<{
      servicePackageId: string;
      servicePackageName: string;
      serviceId: string;
      serviceName: string;
      durationMinutes: number;
      startAt: string | null;
      endAt: string | null;
    }> = [];

    if (resource.venueId) {
      const venue = await tx.venue.findUniqueOrThrow({
        where: {
          id: resource.venueId
        }
      });

      resourceName = venue.name;
    }

    if (resource.servicePackageId) {
      const servicePackage =
        await tx.servicePackage.findUniqueOrThrow({
          where: {
            id: resource.servicePackageId
          },
          include: {
            service: true
          }
        });

      const duration = servicePackage.durationMinutes ?? 120;
      resourceName = servicePackage.name;

      if (duration <= 0) {
        warnings.push(
          `Selection ${selection.id} has an invalid duration`
        );
      }

      directService = {
        serviceId: servicePackage.serviceId,
        serviceName: servicePackage.service.name,
        durationMinutes: duration,
        startAt: scheduledAt?.toISOString() ?? null,
        endAt: scheduledAt && duration > 0
          ? new Date(
              scheduledAt.getTime() + duration * 60000
            ).toISOString()
          : null
      };
    }

    if (resource.venuePackageId) {
      const venuePackage =
        await tx.venuePackage.findUniqueOrThrow({
          where: {
            id: resource.venuePackageId
          },
          include: {
            services: {
              include: {
                servicePackage: {
                  include: {
                    service: true
                  }
                }
              },
              orderBy: {
                servicePackageId: "asc"
              }
            }
          }
        });

      resourceName = venuePackage.name;

      const includedServiceIds = new Set<string>();

      for (const included of venuePackage.services) {
        const servicePackage = included.servicePackage;
        const duration = servicePackage.durationMinutes ?? 120;

        const startAt = parent.startDate;
        const endAt = startAt && duration > 0
          ? new Date(
              startAt.getTime() + duration * 60000
            )
          : null;

        if (duration <= 0) {
          warnings.push(
            `Included service ${servicePackage.id} has an invalid duration`
          );
        }

        if (endAt && venueEnd && endAt > venueEnd) {
          warnings.push(
            `Included service ${servicePackage.id} exceeds the venue event duration`
          );
        }

        if (includedServiceIds.has(servicePackage.serviceId)) {
          warnings.push(
            `Venue package ${venuePackage.id} has overlapping offerings of the same service`
          );
        }

        includedServiceIds.add(servicePackage.serviceId);

        includedServices.push({
          servicePackageId: servicePackage.id,
          servicePackageName: servicePackage.name,
          serviceId: servicePackage.serviceId,
          serviceName: servicePackage.service.name,
          durationMinutes: duration,
          startAt: startAt?.toISOString() ?? null,
          endAt: endAt?.toISOString() ?? null
        });
      }
    }

    items.push({
      selectionId: selection.id,
      venueId: resource.venueId,
      venuePackageId: resource.venuePackageId,
      servicePackageId: resource.servicePackageId,
      underlyingVenueId: resolved.underlyingVenueId,
      resourceName,
      scheduledAt: scheduledAt?.toISOString() ?? null,
      estimatedPrice: selection.estimatedPrice.toFixed(2),
      currentPrice: resolved.price.toFixed(2),
      currency: resolved.currency,
      priceChanged,
      directService,
      includedServices
    });
  }

  if (selectedVenueCount > 1) {
    warnings.push(
      "An event may submit only one venue or venue package booking"
    );
  }

  const canonicalQuote = {
    kind,
    parentId,
    eventType: parent.type,
    currency: parent.currency,
    startDate: parent.startDate?.toISOString() ?? null,
    endDate: details.endDate?.toISOString() ?? null,
    timeZone: details.timeZone,
    items
  };

  const reviewFingerprint = createHash("sha256")
    .update(JSON.stringify(canonicalQuote))
    .digest("hex");

  return {
    ...canonicalQuote,
    selectionIds: items.map((item) => item.selectionId),
    estimatedTotal: estimatedTotal.toFixed(2),
    currentTotal: currentTotal.toFixed(2),
    hasPriceChanges: items.some(
      (item) => item.priceChanged
    ),
    warnings,
    canSubmit: kind === "event" && warnings.length === 0,
    reviewFingerprint
  };
}

export async function getEventSelectionReview(
  kind: SelectionParentKind,
  parentId: string,
  ownerId: string,
  selectionIds?: string[]
) {
  return withSelectionTransaction((tx) =>
    buildEventSelectionReview(
      tx,
      kind,
      parentId,
      ownerId,
      selectionIds
    )
  );
}
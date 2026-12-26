
import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database";

export class ReviewServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ReviewServiceError";
    this.statusCode = statusCode;
  }
}

export interface ReviewInput {
  rating: number;
  comment?: string;
}

export interface ReviewListInput {
  page: number;
  limit: number;
}

function getPagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

function summarizeRatings(ratings: number[]) {
  const total = ratings.length;
  const average =
    total === 0
      ? 0
      : Math.round(
          (ratings.reduce((sum, rating) => sum + rating, 0) / total) * 100,
        ) / 100;

  return { average, count: total };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function createBookingReview(
  customerId: string,
  bookingId: string,
  input: ReviewInput,
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findFirst({
          where: {
            id: bookingId,
            event: { is: { ownerId: customerId } },
          },
          select: {
            id: true,
            status: true,
            venueId: true,
            servicePackageId: true,
          },
        });

        if (!booking) {
          throw new ReviewServiceError("Booking not found.", 404);
        }

        if (booking.status !== "COMPLETED") {
          throw new ReviewServiceError(
            "Only completed bookings can be reviewed.",
            409,
          );
        }

        if (!booking.venueId && !booking.servicePackageId) {
          throw new ReviewServiceError(
            "This booking is not linked to a reviewable listing.",
            409,
          );
        }

        return tx.review.create({
          data: {
            bookingId: booking.id,
            userId: customerId,
            rating: input.rating,
            comment: input.comment,
          },
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof ReviewServiceError) {
      throw error;
    }

    if (isUniqueConstraintError(error)) {
      throw new ReviewServiceError(
        "This booking already has a review.",
        409,
      );
    }

    throw error;
  }
}

export async function updateCustomerReview(
  customerId: string,
  reviewId: string,
  input: ReviewInput,
) {
  const existing = await prisma.review.findFirst({
    where: { id: reviewId, userId: customerId },
    select: { id: true },
  });

  if (!existing) {
    throw new ReviewServiceError("Review not found.", 404);
  }

  return prisma.review.update({
    where: { id: existing.id },
    data: {
      rating: input.rating,
      comment: input.comment,
    },
    include: {
      user: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  });
}

export async function deleteCustomerReview(
  customerId: string,
  reviewId: string,
) {
  const result = await prisma.review.deleteMany({
    where: { id: reviewId, userId: customerId },
  });

  if (result.count === 0) {
    throw new ReviewServiceError("Review not found.", 404);
  }

  return { deleted: true };
}

export async function listCustomerReviews(
  customerId: string,
  input: ReviewListInput,
) {
  const where: Prisma.ReviewWhereInput = { userId: customerId };

  const [reviews, total] = await prisma.$transaction([
    prisma.review.findMany({
      where,
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true },
        },
        booking: {
          select: {
            id: true,
            venue: {
              select: { id: true, name: true, city: true },
            },
            servicePackage: {
              select: {
                id: true,
                name: true,
                service: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    }),
    prisma.review.count({ where }),
  ]);

  return {
    reviews,
    pagination: getPagination(input.page, input.limit, total),
  };
}

async function listListingReviews(
  where: Prisma.ReviewWhereInput,
  input: ReviewListInput,
) {
  where = { ...where, isModerationActive: true };
  const [reviews, total, ratingRows] = await prisma.$transaction([
    prisma.review.findMany({
      where,
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    }),
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      select: { rating: true },
    }),
  ]);

  const stats = summarizeRatings(ratingRows.map((row) => row.rating));

  return {
    reviews,
    rating: stats,
    pagination: getPagination(input.page, input.limit, total),
  };
}

export async function listVenueReviews(
  venueId: string,
  input: ReviewListInput,
) {
  return listListingReviews(
    {
      booking: {
        is: { venueId },
      },
    },
    input,
  );
}

export async function listServiceReviews(
  serviceId: string,
  input: ReviewListInput,
) {
  return listListingReviews(
    {
      booking: {
        is: {
          servicePackage: {
            is: { serviceId },
          },
        },
      },
    },
    input,
  );
}

export async function getVenueRatingStatistics(venueId: string) {
  const rows = await prisma.review.findMany({
    where: { isModerationActive: true, booking: { is: { venueId } } },
    select: { rating: true },
  });

  const stats = summarizeRatings(rows.map((row) => row.rating));

  return {
    venueId,
    averageRating: stats.average,
    reviewCount: stats.count,
  };
}

export async function getServiceRatingStatistics(serviceId: string) {
  const rows = await prisma.review.findMany({
    where: {
      isModerationActive: true,
      booking: {
        is: {
          servicePackage: { is: { serviceId } },
        },
      },
    },
    select: { rating: true },
  });

  const stats = summarizeRatings(rows.map((row) => row.rating));

  return {
    serviceId,
    averageRating: stats.average,
    reviewCount: stats.count,
  };
}

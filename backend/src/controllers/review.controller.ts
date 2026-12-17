
import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  createBookingReview,
  deleteCustomerReview,
  getServiceRatingStatistics,
  getVenueRatingStatistics,
  listCustomerReviews,
  listServiceReviews,
  listVenueReviews,
  ReviewServiceError,
  updateCustomerReview,
} from "../services/review.service";
import { z } from "zod";

const idSchema = z.uuid();

const reviewBodySchema = z.strictObject({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
});

const paginationSchema = z.strictObject({
  page: z.string().regex(/^[1-9]\d*$/).optional(),
  limit: z.string().regex(/^[1-9]\d*$/).optional(),
});

function parsePagination(query: AuthenticatedRequest["query"]) {
  const parsed = paginationSchema.safeParse(query);

  if (!parsed.success) {
    return null;
  }

  const page = Number(parsed.data.page ?? "1");
  const limit = Number(parsed.data.limit ?? "10");

  if (
    !Number.isSafeInteger(page) ||
    page > 100000 ||
    !Number.isSafeInteger(limit) ||
    limit > 50
  ) {
    return null;
  }

  return { page, limit };
}

function handleReviewError(
  error: unknown,
  next: NextFunction,
  res: Response,
): void {
  if (error instanceof ReviewServiceError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }

  next(error);
}

export async function createReview(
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

    const bookingId = idSchema.safeParse(req.params.bookingId);
    const body = reviewBodySchema.safeParse(req.body);

    if (!bookingId.success || !body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid review data",
        errors: body.success
          ? undefined
          : body.error.flatten().fieldErrors,
      });
      return;
    }

    const review = await createBookingReview(
      req.userId,
      bookingId.data,
      body.data,
    );

    res.status(201).json({
      success: true,
      message: "Review created successfully",
      data: { review },
    });
  } catch (error) {
    handleReviewError(error, next, res);
  }
}

export async function updateReview(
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

    const reviewId = idSchema.safeParse(req.params.reviewId);
    const body = reviewBodySchema.safeParse(req.body);

    if (!reviewId.success || !body.success) {
      res.status(400).json({
        success: false,
        message: "Invalid review data",
        errors: body.success
          ? undefined
          : body.error.flatten().fieldErrors,
      });
      return;
    }

    const review = await updateCustomerReview(
      req.userId,
      reviewId.data,
      body.data,
    );

    res.status(200).json({
      success: true,
      message: "Review updated successfully",
      data: { review },
    });
  } catch (error) {
    handleReviewError(error, next, res);
  }
}

export async function deleteReview(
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

    const reviewId = idSchema.safeParse(req.params.reviewId);

    if (!reviewId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid review ID",
      });
      return;
    }

    const result = await deleteCustomerReview(
      req.userId,
      reviewId.data,
    );

    res.status(200).json({
      success: true,
      message: "Review deleted successfully",
      data: result,
    });
  } catch (error) {
    handleReviewError(error, next, res);
  }
}

export async function getMyReviews(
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

    const pagination = parsePagination(req.query);

    if (!pagination) {
      res.status(400).json({
        success: false,
        message: "Invalid pagination filters",
      });
      return;
    }

    const result = await listCustomerReviews(
      req.userId,
      pagination,
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getVenueReviews(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const venueId = idSchema.safeParse(req.params.venueId);
    const pagination = parsePagination(req.query);

    if (!venueId.success || !pagination) {
      res.status(400).json({
        success: false,
        message: "Invalid review query",
      });
      return;
    }

    const [result, rating] = await Promise.all([
      listVenueReviews(venueId.data, pagination),
      getVenueRatingStatistics(venueId.data),
    ]);

    res.status(200).json({
      success: true,
      data: { ...result, rating },
    });
  } catch (error) {
    next(error);
  }
}

export async function getServiceReviews(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const serviceId = idSchema.safeParse(req.params.serviceId);
    const pagination = parsePagination(req.query);

    if (!serviceId.success || !pagination) {
      res.status(400).json({
        success: false,
        message: "Invalid review query",
      });
      return;
    }

    const [result, rating] = await Promise.all([
      listServiceReviews(serviceId.data, pagination),
      getServiceRatingStatistics(serviceId.data),
    ]);

    res.status(200).json({
      success: true,
      data: { ...result, rating },
    });
  } catch (error) {
    next(error);
  }
}

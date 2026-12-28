
import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import type { MarketplaceRequest } from "../middleware/marketplace.middleware";
import {
  BookingServiceError,
  createBooking,
  getCustomerBookings,
  getCustomerBookingById,
  getProviderBookings,
  getProviderBookingById,
  respondToBooking,
  completeBooking,
  requestBookingCancellation,
  respondToCancellation
} from "../services/booking.service";
import {
  bookingIdSchema,
  createBookingSchema,
  bookingStatusSchema,
  cancellationRequestSchema,
  cancellationResponseSchema
} from "../validators/booking.validator";

function handleError(
  error: unknown,
  next: NextFunction,
  res: Response
) {
  if (error instanceof BookingServiceError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message
    });
    return;
  }

  next(error);
}

export async function createCustomerBooking(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const parsed = createBookingSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid booking data",
        errors: parsed.error.flatten().fieldErrors
      });
      return;
    }

    const booking = await createBooking(req.userId, parsed.data);

    res.status(201).json({
      success: true,
      message: "Booking request created successfully",
      data: { booking }
    });
  } catch (error) {
    handleError(error, next, res);
  }
}

export async function listCustomerBookings(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const bookings = await getCustomerBookings(req.userId);

    res.status(200).json({
      success: true,
      data: { bookings }
    });
  } catch (error) {
    next(error);
  }
}

export async function getCustomerBooking(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const parsedId = bookingIdSchema.safeParse(req.params.bookingId);

    if (!parsedId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
      return;
    }

    const booking = await getCustomerBookingById(
      parsedId.data,
      req.userId
    );

    if (!booking) {
      res.status(404).json({
        success: false,
        message: "Booking not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: { booking }
    });
  } catch (error) {
    next(error);
  }
}

export async function listProviderBookings(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.providerId) {
      res.status(403).json({
        success: false,
        message: "Approved provider access required"
      });
      return;
    }

    const bookings = await getProviderBookings(req.providerId);

    res.status(200).json({
      success: true,
      data: { bookings }
    });
  } catch (error) {
    next(error);
  }
}

export async function getProviderBooking(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.providerId) {
      res.status(403).json({
        success: false,
        message: "Approved provider access required"
      });
      return;
    }

    const parsedId = bookingIdSchema.safeParse(req.params.bookingId);

    if (!parsedId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
      return;
    }

    const booking = await getProviderBookingById(
      parsedId.data,
      req.providerId
    );

    if (!booking) {
      res.status(404).json({
        success: false,
        message: "Booking not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: { booking }
    });
  } catch (error) {
    next(error);
  }
}

export async function updateBookingDecision(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.providerId) {
      res.status(403).json({
        success: false,
        message: "Approved provider access required"
      });
      return;
    }

    const parsedId = bookingIdSchema.safeParse(req.params.bookingId);
    const parsedBody = bookingStatusSchema.safeParse(req.body);

    if (!parsedId.success || !parsedBody.success) {
      res.status(400).json({
        success: false,
        message: "Invalid booking decision",
        errors: parsedBody.success
          ? undefined
          : parsedBody.error.flatten().fieldErrors
      });
      return;
    }

    const booking = await respondToBooking(
      parsedId.data,
      req.providerId,
      parsedBody.data.status
    );

    res.status(200).json({
      success: true,
      message: "Booking decision saved successfully",
      data: { booking }
    });
  } catch (error) {
    handleError(error, next, res);
  }
}

export async function completeProviderBooking(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.providerId) {
      res.status(403).json({
        success: false,
        message: "Approved provider access required"
      });
      return;
    }

    const parsedId = bookingIdSchema.safeParse(req.params.bookingId);

    if (!parsedId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
      return;
    }

    const booking = await completeBooking(parsedId.data, req.providerId);

    res.status(200).json({
      success: true,
      message: "Booking marked as completed",
      data: { booking }
    });
  } catch (error) {
    handleError(error, next, res);
  }
}

export async function requestCancellation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const parsedId = bookingIdSchema.safeParse(req.params.bookingId);
    const parsedBody = cancellationRequestSchema.safeParse(req.body);

    if (!parsedId.success || !parsedBody.success) {
      res.status(400).json({
        success: false,
        message: "Invalid cancellation request",
        errors: parsedBody.success
          ? undefined
          : parsedBody.error.flatten().fieldErrors
      });
      return;
    }

    const cancellation = await requestBookingCancellation(
      parsedId.data,
      req.userId,
      parsedBody.data.reason
    );

    res.status(201).json({
      success: true,
      message: "Cancellation request submitted successfully",
      data: { cancellation }
    });
  } catch (error) {
    handleError(error, next, res);
  }
}

export async function updateCancellationDecision(
  req: MarketplaceRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.providerId) {
      res.status(403).json({
        success: false,
        message: "Approved provider access required"
      });
      return;
    }

    const parsedId = bookingIdSchema.safeParse(
      req.params.cancellationId
    );

    const parsedBody = cancellationResponseSchema.safeParse(req.body);

    if (!parsedId.success || !parsedBody.success) {
      res.status(400).json({
        success: false,
        message: "Invalid cancellation decision",
        errors: parsedBody.success
          ? undefined
          : parsedBody.error.flatten().fieldErrors
      });
      return;
    }

    const cancellation = await respondToCancellation(
      parsedId.data,
      req.providerId,
      parsedBody.data.status,
      parsedBody.data.providerResponse
    );

    res.status(200).json({
      success: true,
      message: "Cancellation decision saved successfully",
      data: { cancellation }
    });
  } catch (error) {
    handleError(error, next, res);
  }
}

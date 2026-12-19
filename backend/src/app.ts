import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import errorHandler from "./middleware/error.middleware";
import authRoutes from "./routes/auth.routes";
import providerRoutes from "./routes/provider.routes";
import venueRoutes from "./routes/venue.routes";
import serviceRoutes from "./routes/service.routes";
import adminRoutes from "./routes/admin.routes";
import favoriteRoutes from "./routes/favorite.routes";
import reviewRoutes from "./routes/review.routes";
import {
  authenticateToken,
  AuthenticatedRequest,
} from "./middleware/auth.middleware";
import { createEventsRouter } from "./routes/events.database";
import { createEventDraftsRouter } from "./routes/event-draft.routes";
import { createPublicGuestInvitationRouter } from "./routes/guest-invitation.routes";
import bookingRoutes from "./routes/booking.routes";
import notificationRoutes from "./routes/notification.routes";
import paymentRoutes from "./routes/payment.routes";

const app = express();

const eventsRouter = createEventsRouter(
  authenticateToken,
  (req) => (req as AuthenticatedRequest).userId,
);

const eventDraftsRouter = createEventDraftsRouter(
  authenticateToken,
  (req) => (req as AuthenticatedRequest).userId,
);

app.use(helmet());

app.use("/api/auth", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  }),
);

app.use(express.json());
const redactGuestCredentialParseErrors: ErrorRequestHandler = (error, req, res, next) => {
  if (/^\/api\/guest-invitations(?:\/|$)/.test(req.path) ||
      /^\/api\/events\/[^/]+\/(?:check-ins|guests\/[^/]+\/(?:qr|invitations))(?:\/|$)/.test(req.path)) {
    res.setHeader("Cache-Control", "no-store");
    res.status(error?.status === 413 ? 413 : 400).json({ success: false, message: "Invalid request body" });
    return;
  }
  next(error);
};
app.use(redactGuestCredentialParseErrors);
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Gather backend is running",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/venues", venueRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/events", eventsRouter);
app.use("/api/event-drafts", eventDraftsRouter);
app.use("/api/guest-invitations", createPublicGuestInvitationRouter());
app.use("/api/bookings", bookingRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/payments", paymentRoutes);

app.use(errorHandler);

export default app;

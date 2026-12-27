import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import path from "node:path";
import { existsSync } from "node:fs";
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

if (process.env.TRUST_AZURE_INGRESS === "true") {
  app.set("trust proxy", 1);
}

const configuredFrontendDir = process.env.FRONTEND_BUILD_DIR?.trim();

const frontendBuildDir = configuredFrontendDir
  ? path.resolve(configuredFrontendDir)
  : undefined;

const frontendIndex = frontendBuildDir
  ? path.join(frontendBuildDir, "index.html")
  : undefined;

if (frontendIndex && !existsSync(frontendIndex)) {
  throw new Error("Frontend build index.html was not found");
}

const eventsRouter = createEventsRouter(
  authenticateToken,
  (req) => (req as AuthenticatedRequest).userId,
);

const eventDraftsRouter = createEventDraftsRouter(
  authenticateToken,
  (req) => (req as AuthenticatedRequest).userId,
);

if (frontendBuildDir) {
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", "data:", "https:", "blob:"],
          upgradeInsecureRequests:
            process.env.NODE_ENV === "production" ? [] : null,
        },
      },
    }),
  );
} else {
  app.use(helmet());
}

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

const redactGuestCredentialParseErrors: ErrorRequestHandler = (
  error,
  req,
  res,
  next,
) => {
  if (
    /^\/api\/guest-invitations(?:\/|$)/.test(req.path) ||
    /^\/api\/events\/[^/]+\/(?:check-ins|guests\/[^/]+\/(?:qr|invitations))(?:\/|$)/.test(
      req.path,
    )
  ) {
    res.setHeader("Cache-Control", "no-store");

    res.status(error?.status === 413 ? 413 : 400).json({
      success: false,
      message: "Invalid request body",
    });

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

if (frontendBuildDir && frontendIndex) {
  app.use("/api", (_req, res) => {
    res.status(404).json({
      success: false,
      message: "API endpoint not found",
    });
  });

  app.use(
    express.static(frontendBuildDir, {
      index: false,
      dotfiles: "ignore",
    }),
  );

  app.get("*", (req, res, next) => {
    if (
      req.path.startsWith("/static/") ||
      path.extname(req.path) ||
      !req.accepts("html")
    ) {
      next();
      return;
    }

    res.setHeader("Cache-Control", "no-store");
    res.sendFile(frontendIndex);
  });
}

app.use(errorHandler);

export default app;
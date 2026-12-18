
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Service Management integration", () => {
  const suffix = crypto.randomUUID();

  let providerUserId: string;
  let otherProviderUserId: string;
  let customerId: string;
  let providerId: string;
  let otherProviderId: string;
  let serviceId: string;
  let packageId: string;
  let eventId: string;
  let bookingId: string;
  let paymentId: string;

  let providerToken: string;
  let otherProviderToken: string;

  before(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

    if (databaseUrl.pathname !== "/gather_pr16_test") {
      throw new Error("Tests must use gather_pr16_test");
    }

    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";

    const providerUser = await prisma.user.create({
      data: {
        firstName: "Service",
        lastName: "Provider",
        email: `service-provider-${suffix}@example.com`,
        passwordHash: "test-hash",
        role: "PROVIDER",
      },
    });

    const otherProviderUser = await prisma.user.create({
      data: {
        firstName: "Other",
        lastName: "Provider",
        email: `other-service-provider-${suffix}@example.com`,
        passwordHash: "test-hash",
        role: "PROVIDER",
      },
    });

    const customer = await prisma.user.create({
      data: {
        firstName: "Test",
        lastName: "Customer",
        email: `service-customer-${suffix}@example.com`,
        passwordHash: "test-hash",
      },
    });

    providerUserId = providerUser.id;
    otherProviderUserId = otherProviderUser.id;
    customerId = customer.id;

    providerToken = generateAccessToken(providerUserId);
    otherProviderToken = generateAccessToken(otherProviderUserId);

    const provider = await prisma.provider.create({
      data: {
        userId: providerUserId,
        businessName: "Service Test Provider",
        status: "APPROVED",
      },
    });

    const otherProvider = await prisma.provider.create({
      data: {
        userId: otherProviderUserId,
        businessName: "Other Service Test Provider",
        status: "APPROVED",
      },
    });

    providerId = provider.id;
    otherProviderId = otherProvider.id;
  });

  after(async () => {
    if (paymentId) {
      await prisma.payment.deleteMany({
        where: { id: paymentId },
      });
    }

    if (bookingId) {
      await prisma.booking.deleteMany({
        where: { id: bookingId },
      });
    }

    if (eventId) {
      await prisma.event.deleteMany({
        where: { id: eventId },
      });
    }

    if (packageId) {
      await prisma.servicePackage.deleteMany({
        where: { id: packageId },
      });
    }

    if (serviceId) {
      await prisma.service.deleteMany({
        where: { id: serviceId },
      });
    }

    if (providerId || otherProviderId) {
      await prisma.provider.deleteMany({
        where: {
          id: {
            in: [providerId, otherProviderId].filter(Boolean),
          },
        },
      });
    }

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [providerUserId, otherProviderUserId, customerId].filter(Boolean),
        },
      },
    });
  });

  it("creates a service for an approved provider", async () => {
    const response = await request(app)
      .post("/api/services")
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        name: "Test Photography Service",
        description: "Professional event photography",
        category: "PHOTOGRAPHY",
        supportedEventTypes: ["WEDDING", "BIRTHDAY"],
        price: 5000,
        currency: "EGP",
      });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.service.providerId, providerId);

    serviceId = response.body.data.service.id;
  });

  it("rejects unauthenticated service creation", async () => {
    const response = await request(app)
      .post("/api/services")
      .send({
        name: "Unauthorized Service",
        description: "Unauthorized service",
        category: "PHOTOGRAPHY",
        price: 1000,
      });

    assert.equal(response.status, 401);
  });

  it("lists only the authenticated provider's services", async () => {
    const response = await request(app)
      .get("/api/providers/me/services")
      .set("Cookie", `accessToken=${providerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    assert.ok(
      response.body.data.services.some(
        (service: { id: string }) => service.id === serviceId,
      ),
    );
  });

  it("updates service information", async () => {
    const response = await request(app)
      .patch(`/api/services/${serviceId}`)
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        name: "Updated Photography Service",
        price: 6500,
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.service.name, "Updated Photography Service");
  });

  it("prevents another provider from updating the service", async () => {
    const response = await request(app)
      .patch(`/api/services/${serviceId}`)
      .set("Cookie", `accessToken=${otherProviderToken}`)
      .send({
        name: "Unauthorized Update",
      });

    assert.equal(response.status, 404);
  });

  it("creates a service package", async () => {
    const response = await request(app)
      .post(`/api/services/${serviceId}/packages`)
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        name: "Wedding Photography Package",
        description: "Full wedding photography coverage",
        price: 12000,
        currency: "EGP",
        durationMinutes: 480,
      });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);

    packageId = response.body.data.package.id;
  });

  it("lists service packages", async () => {
    const response = await request(app)
      .get(`/api/services/${serviceId}/packages`)
      .set("Cookie", `accessToken=${providerToken}`);

    assert.equal(response.status, 200);

    assert.ok(
      response.body.data.packages.some(
        (item: { id: string }) => item.id === packageId,
      ),
    );
  });

  it("updates a service package", async () => {
    const response = await request(app)
      .patch(`/api/services/${serviceId}/packages/${packageId}`)
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        price: 15000,
      });

    assert.equal(response.status, 200);
    assert.equal(Number(response.body.data.package.price), 15000);
  });

  it("prevents another provider from updating the package", async () => {
    const response = await request(app)
      .patch(`/api/services/${serviceId}/packages/${packageId}`)
      .set("Cookie", `accessToken=${otherProviderToken}`)
      .send({
        price: 20000,
      });

    assert.equal(response.status, 404);
  });

  it("preserves booking and payment history after package deactivation", async () => {
    const event = await prisma.event.create({
      data: {
        ownerId: customerId,
        title: "Service Package History Test",
        type: "WEDDING",
        startDate: new Date("2027-03-10T10:00:00.000Z"),
        endDate: new Date("2027-03-10T14:00:00.000Z"),
        timeZone: "Africa/Cairo",
        city: "Cairo",
      },
    });

    eventId = event.id;

    const booking = await prisma.booking.create({
      data: {
        eventId,
        servicePackageId: packageId,
        status: "CONFIRMED",
        totalPrice: 15000,
        currency: "EGP",
        scheduledAt: new Date("2027-03-10T10:00:00.000Z"),
      },
    });

    bookingId = booking.id;

    const payment = await prisma.payment.create({
      data: {
        bookingId,
        type: "FULL",
        status: "SUCCEEDED",
        amount: 15000,
        currency: "EGP",
        paidAt: new Date("2027-02-01T10:00:00.000Z"),
      },
    });

    paymentId = payment.id;

    const response = await request(app)
      .patch(`/api/services/${serviceId}/packages/${packageId}/status`)
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        isActive: false,
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.package.isActive, false);

    const storedPackage = await prisma.servicePackage.findUniqueOrThrow({
      where: { id: packageId },
    });

    const storedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
    });

    const storedPayment = await prisma.payment.findUniqueOrThrow({
      where: { id: paymentId },
    });

    assert.equal(storedPackage.isActive, false);

    assert.equal(storedBooking.id, bookingId);
    assert.equal(storedBooking.servicePackageId, packageId);
    assert.equal(storedBooking.status, "CONFIRMED");
    assert.equal(Number(storedBooking.totalPrice), 15000);
    assert.equal(storedBooking.currency, "EGP");

    assert.equal(storedPayment.id, paymentId);
    assert.equal(storedPayment.bookingId, bookingId);
    assert.equal(storedPayment.status, "SUCCEEDED");
    assert.equal(Number(storedPayment.amount), 15000);
    assert.equal(storedPayment.currency, "EGP");
  });

  it("deactivates a service without deleting it", async () => {
    const response = await request(app)
      .patch(`/api/services/${serviceId}/status`)
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        isActive: false,
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.service.isActive, false);

    const storedService = await prisma.service.findUnique({
      where: { id: serviceId },
    });

    assert.ok(storedService);
    assert.equal(storedService.isActive, false);
  });
});

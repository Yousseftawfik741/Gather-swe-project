import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it, before, after } from "node:test";
import request from "supertest";

import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Event Draft API", () => {
  const ownerId = randomUUID();
  const otherOwnerId = randomUUID();

  let ownerToken: string;
  let otherOwnerToken: string;
  let draftId: string;

  let databaseVerified = false;

  before(async () => {
    const databaseUrl = new URL(
      process.env.DATABASE_URL ?? ""
    );

    if (
      databaseUrl.pathname !== "/gather_pr16_test" ||
      databaseUrl.hostname !== "localhost"
    ) {
      throw new Error(
        "Tests must use the local test database"
      );
    }

    databaseVerified = true;

    process.env.JWT_SECRET =
      "GatherDevelopmentTestSecret123456789!";

    await prisma.user.createMany({
      data: [
        {
          id: ownerId,
          firstName: "Draft",
          lastName: "Owner",
          email: `${ownerId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        },
        {
          id: otherOwnerId,
          firstName: "Other",
          lastName: "Owner",
          email: `${otherOwnerId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        }
      ]
    });

    ownerToken = generateAccessToken(ownerId);
    otherOwnerToken = generateAccessToken(otherOwnerId);
  });

  after(async () => {
    try {
      if (databaseVerified) {
        await prisma.eventDraft.deleteMany({
          where: {
            ownerId: {
              in: [ownerId, otherOwnerId]
            }
          }
        });

        await prisma.event.deleteMany({
          where: {
            ownerId: {
              in: [ownerId, otherOwnerId]
            }
          }
        });

        await prisma.user.deleteMany({
          where: {
            id: {
              in: [ownerId, otherOwnerId]
            }
          }
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it("rejects unauthenticated requests", async () => {
    const response = await request(app)
      .get("/api/event-drafts");

    assert.equal(response.status, 401);
  });

  it("rejects unauthenticated draft creation", async () => {
    const response = await request(app)
      .post("/api/event-drafts")
      .send({
        title: "Unauthorized Draft"
      });

    assert.equal(response.status, 401);
  });

  it("creates a draft for the authenticated owner", async () => {
    const response = await request(app)
      .post("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        title: "Ownership Test Draft",
        type: "WEDDING"
      });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.ownerId, ownerId);

    draftId = response.body.data.id;

    assert.ok(draftId);
  });

  it("prevents another user from retrieving a draft", async () => {
    const response = await request(app)
      .get(`/api/event-drafts/${draftId}`)
      .set("Cookie", `accessToken=${otherOwnerToken}`);

    assert.equal(response.status, 404);
  });

  it("does not expose drafts in another user's list", async () => {
    const response = await request(app)
      .get("/api/event-drafts")
      .set("Cookie", `accessToken=${otherOwnerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.length, 0);
  });

  it("prevents another user from updating a draft", async () => {
    const response = await request(app)
      .patch(`/api/event-drafts/${draftId}`)
      .set("Cookie", `accessToken=${otherOwnerToken}`)
      .send({
        title: "Unauthorized Update"
      });

    assert.equal(response.status, 404);
  });

  it("prevents another user from deleting a draft", async () => {
    const response = await request(app)
      .delete(`/api/event-drafts/${draftId}`)
      .set("Cookie", `accessToken=${otherOwnerToken}`);

    assert.equal(response.status, 404);
  });

  it("prevents another user from completing a draft", async () => {
    const response = await request(app)
      .post(`/api/event-drafts/${draftId}/complete`)
      .set("Cookie", `accessToken=${otherOwnerToken}`)
      .send({});

    assert.equal(response.status, 404);
  });

  it("preserves the original draft after unauthorized requests", async () => {
    const response = await request(app)
      .get(`/api/event-drafts/${draftId}`)
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.ownerId, ownerId);
    assert.equal(
      response.body.data.title,
      "Ownership Test Draft"
    );
    assert.equal(response.body.data.completedAt, null);
  });

  it("creates an empty event draft", async () => {
    const response = await request(app)
      .post("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({});

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.ownerId, ownerId);
    assert.equal(response.body.data.title, null);
    assert.equal(response.body.data.currency, "EGP");
    assert.equal(response.body.data.completedAt, null);
  });

  it("retrieves all drafts belonging to the owner", async () => {
    const response = await request(app)
      .get("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.ok(Array.isArray(response.body.data));

    assert.ok(
      response.body.data.some(
        (draft: { id: string }) => draft.id === draftId
      )
    );

    assert.ok(
      response.body.data.every(
        (draft: { ownerId: string }) =>
          draft.ownerId === ownerId
      )
    );
  });

  it("retrieves an individual event draft", async () => {
    const response = await request(app)
      .get(`/api/event-drafts/${draftId}`)
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.id, draftId);
    assert.equal(response.body.data.ownerId, ownerId);
  });

  it("updates an existing event draft", async () => {
    const response = await request(app)
      .patch(`/api/event-drafts/${draftId}`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        title: "Updated Wedding Draft",
        guestCount: 200
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(
      response.body.data.title,
      "Updated Wedding Draft"
    );
    assert.equal(response.body.data.guestCount, 200);
    assert.equal(response.body.data.type, "WEDDING");
  });

  it("allows optional fields to be cleared", async () => {
    const response = await request(app)
      .patch(`/api/event-drafts/${draftId}`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        guestCount: null
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.guestCount, null);
  });

  it("rejects invalid draft creation data", async () => {
    const response = await request(app)
      .post("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        guestCount: -10
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });

  it("rejects invalid draft update data", async () => {
    const response = await request(app)
      .patch(`/api/event-drafts/${draftId}`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        guestCount: -20
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });

  it("rejects invalid draft IDs", async () => {
    const response = await request(app)
      .get("/api/event-drafts/invalid-id")
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 400);
  });

  it("returns 404 for a nonexistent draft", async () => {
    const response = await request(app)
      .get(`/api/event-drafts/${randomUUID()}`)
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 404);
  });

  it("deletes an incomplete event draft", async () => {
    const created = await request(app)
      .post("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        title: "Draft to Delete"
      });

    assert.equal(created.status, 201);

    const deleteId = created.body.data.id;

    const deleted = await request(app)
      .delete(`/api/event-drafts/${deleteId}`)
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(deleted.status, 204);

    const retrieved = await request(app)
      .get(`/api/event-drafts/${deleteId}`)
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(retrieved.status, 404);
  });

  it("does not create actual events when saving drafts", async () => {
    const eventCount = await prisma.event.count({
      where: {
        ownerId
      }
    });

    assert.equal(eventCount, 0);
  });

  let completedDraftId: string;
  let completedEventId: string;

  it("rejects completion of an incomplete draft", async () => {
    const response = await request(app)
      .post(`/api/event-drafts/${draftId}/complete`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({});

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });

  it("rejects additional data during completion", async () => {
    const response = await request(app)
      .post(`/api/event-drafts/${draftId}/complete`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        title: "Unexpected Title"
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });

  it("returns 404 when completing a nonexistent draft", async () => {
    const response = await request(app)
      .post(`/api/event-drafts/${randomUUID()}/complete`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({});

    assert.equal(response.status, 404);
  });

  it("completes a valid draft and creates an actual event", async () => {
    const created = await request(app)
      .post("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        title: "Complete Wedding",
        type: "WEDDING",
        startDate: "2027-12-20T15:00:00+02:00",
        timeZone: "Africa/Cairo",
        guestCount: 150,
        plannedBudget: 25000,
        externalVenueName: "Garden Hall"
      });

    assert.equal(created.status, 201);

    completedDraftId = created.body.data.id;

    const response = await request(app)
      .post(`/api/event-drafts/${completedDraftId}/complete`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({});

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.ownerId, ownerId);
    assert.equal(response.body.data.title, "Complete Wedding");
    assert.equal(response.body.data.type, "WEDDING");

    completedEventId = response.body.data.id;

    assert.ok(completedEventId);

    const event = await prisma.event.findUnique({
      where: {
        id: completedEventId
      }
    });

    assert.ok(event);
    assert.equal(event.ownerId, ownerId);
  });

  it("preserves completion information in the draft", async () => {
    const response = await request(app)
      .get(`/api/event-drafts/${completedDraftId}`)
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 200);
    assert.ok(response.body.data.completedAt);

    assert.equal(
      response.body.data.completedEventId,
      completedEventId
    );
  });

  it("excludes completed drafts from the active draft list", async () => {
    const response = await request(app)
      .get("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 200);

    assert.ok(
      response.body.data.every(
        (draft: { id: string }) =>
          draft.id !== completedDraftId
      )
    );
  });

  it("returns the same event when completion is repeated", async () => {
    const countBefore = await prisma.event.count({
      where: { ownerId }
    });

    const response = await request(app)
      .post(`/api/event-drafts/${completedDraftId}/complete`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({});

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.id,
      completedEventId
    );

    const countAfter = await prisma.event.count({
      where: { ownerId }
    });

    assert.equal(countAfter, countBefore);
  });

  it("prevents updates to a completed draft", async () => {
    const response = await request(app)
      .patch(`/api/event-drafts/${completedDraftId}`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        title: "Modified Completed Draft"
      });

    assert.equal(response.status, 409);
    assert.equal(response.body.success, false);
  });

  it("prevents deletion of a completed draft", async () => {
    const response = await request(app)
      .delete(`/api/event-drafts/${completedDraftId}`)
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 404);

    const savedDraft = await prisma.eventDraft.findUnique({
      where: {
        id: completedDraftId
      }
    });

    assert.ok(savedDraft);
    assert.ok(savedDraft.completedAt);
  });
});
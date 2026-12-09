import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import {
  generateAccessToken,
  verifyAccessToken,
} from "../utils/token";

const validSecret = "GatherDevelopmentTestSecret123456789!";
const validUserId = "550e8400-e29b-41d4-a716-446655440000";

describe("JWT utilities", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = validSecret;
  });

  it("generates and verifies a valid token", () => {
    const token = generateAccessToken(validUserId);

    assert.equal(verifyAccessToken(token), validUserId);
  });

  it("rejects expired tokens", () => {
    const token = jwt.sign(
      { sub: validUserId },
      validSecret,
      { expiresIn: "-1s", algorithm: "HS256" },
    );

    assert.equal(verifyAccessToken(token), null);
  });

  it("rejects tokens signed with an unsupported algorithm", () => {
    const token = jwt.sign(
      { sub: validUserId },
      validSecret,
      { algorithm: "HS384" },
    );

    assert.equal(verifyAccessToken(token), null);
  });

  it("rejects tokens signed with a different secret", () => {
    const token = jwt.sign(
      { sub: validUserId },
      "DifferentGatherTestSecret123456789!",
      { algorithm: "HS256", expiresIn: "15m" },
    );

    assert.equal(verifyAccessToken(token), null);
  });

  it("rejects invalid user identifiers during token generation", () => {
    assert.throws(
      () => generateAccessToken("test-user-123"),
      /Invalid user identifier/,
    );
  });

  it("rejects signed tokens containing invalid user identifiers", () => {
    const token = jwt.sign(
      { sub: "test-user-123" },
      validSecret,
      { algorithm: "HS256", expiresIn: "15m" },
    );

    assert.equal(verifyAccessToken(token), null);
  });

  it("rejects signed tokens without a user identifier", () => {
    const token = jwt.sign(
      {},
      validSecret,
      { algorithm: "HS256", expiresIn: "15m" },
    );

    assert.equal(verifyAccessToken(token), null);
  });

  it("rejects signed tokens with a non-string user identifier", () => {
    const token = jwt.sign(
      { sub: 123 },
      validSecret,
      { algorithm: "HS256", expiresIn: "15m" },
    );

    assert.equal(verifyAccessToken(token), null);
  });

  it("rejects a missing JWT secret when generating a token", () => {
    delete process.env.JWT_SECRET;

    assert.throws(
      () => generateAccessToken(validUserId),
      /JWT_SECRET/,
    );
  });

  it("rejects a weak JWT secret when generating a token", () => {
    process.env.JWT_SECRET = "weak-secret";

    assert.throws(
      () => generateAccessToken(validUserId),
      /JWT_SECRET/,
    );
  });

  it("rejects verification when the JWT secret is missing", () => {
    const token = generateAccessToken(validUserId);

    delete process.env.JWT_SECRET;

    assert.equal(verifyAccessToken(token), null);
  });
});

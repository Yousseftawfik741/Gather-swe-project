import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import argon2 from "argon2";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE_OPTIONS } from "../config/auth";

describe("Authentication integration", () => {
  const email = `auth-${crypto.randomUUID()}@example.com`;
  const password = "GatherSecurePassword123!";

  before(() => {
    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: { email },
    });
  });

  it("registers a new user and securely hashes the password", async () => {
    const response = await request(app).post("/api/auth/register").send({
      firstName: "Omar",
      lastName: "Test",
      email,
      password,
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.user.email, email);
    assert.ok(response.headers["set-cookie"]);

    const savedUser = await prisma.user.findUnique({
      where: { email },
    });

    assert.ok(savedUser);
    assert.notEqual(savedUser.passwordHash, password);
    assert.ok(await argon2.verify(savedUser.passwordHash, password));
  });

  it("rejects duplicate email registration", async () => {
    const response = await request(app).post("/api/auth/register").send({
      firstName: "Omar",
      lastName: "Duplicate",
      email,
      password,
    });

    assert.equal(response.status, 409);
  });

  it("logs in an existing user", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email,
      password,
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.ok(response.headers["set-cookie"]);
  });

  it("sets secure authentication cookie attributes", async () => {
    assert.equal(ACCESS_TOKEN_COOKIE_OPTIONS.httpOnly, true);
    assert.equal(ACCESS_TOKEN_COOKIE_OPTIONS.sameSite, "lax");
    assert.equal(
      ACCESS_TOKEN_COOKIE_OPTIONS.secure,
      process.env.NODE_ENV === "production",
    );
    assert.equal(ACCESS_TOKEN_COOKIE_OPTIONS.maxAge, 15 * 60 * 1000);
    assert.equal(ACCESS_TOKEN_COOKIE_OPTIONS.path, "/");

    const response = await request(app).post("/api/auth/login").send({
      email,
      password,
    });

    assert.equal(response.status, 200);

    const cookies = response.headers["set-cookie"];
    const cookieList = Array.isArray(cookies) ? cookies : [cookies];
    const accessCookie = cookieList.find((cookie) =>
      cookie.startsWith("accessToken="),
    );

    assert.ok(accessCookie);
    assert.match(accessCookie, /HttpOnly/i);
    assert.match(accessCookie, /SameSite=Lax/i);
    assert.match(accessCookie, /Path=\//i);
    assert.match(accessCookie, /Max-Age=900/i);

    if (process.env.NODE_ENV === "production") {
      assert.match(accessCookie, /Secure/i);
    } else {
      assert.doesNotMatch(accessCookie, /;\s*Secure/i);
    }
  });

  it("rejects incorrect passwords", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email,
      password: "WrongPassword123!",
    });

    assert.equal(response.status, 401);
  });

  it("rejects invalid registration data", async () => {
    const response = await request(app).post("/api/auth/register").send({
      email: "invalid-email",
      password: "123",
    });

    assert.equal(response.status, 400);
  });

  it("logs out an authenticated user", async () => {
    const loginResponse = await request(app).post("/api/auth/login").send({
      email,
      password,
    });

    const cookies = loginResponse.headers["set-cookie"];

    assert.ok(cookies);

    const response = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", cookies);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
  });
});

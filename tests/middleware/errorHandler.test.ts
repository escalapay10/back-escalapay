
import { describe, it, expect, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";
import errorHandler, {
  AppError,
} from "../../src/middleware/errorHandler.js";

describe("Global Error Handler", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Debe devolver un error 500 para errores inesperados", async () => {
    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const app = express();

    app.get("/test-error", (_req, _res, next) => {
      next(new Error("Test error"));
    });

    app.use(errorHandler);

    const response = await request(app).get("/test-error");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      status: "error",
      code: "INTERNAL_SERVER_ERROR",
      message: "Internal server error",
    });

    expect(consoleSpy).toHaveBeenCalled();
  });

  it("Debe devolver correctamente un error personalizado AppError", async () => {
    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const app = express();

    app.get("/test-app-error", (_req, _res, next) => {
      next(
        new AppError(
          400,
          "Saldo insuficiente",
          "INSUFFICIENT_BALANCE"
        )
      );
    });

    app.use(errorHandler);

    const response = await request(app).get("/test-app-error");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      status: "error",
      code: "INSUFFICIENT_BALANCE",
      message: "Saldo insuficiente",
    });

    expect(consoleSpy).toHaveBeenCalled();
  });
});
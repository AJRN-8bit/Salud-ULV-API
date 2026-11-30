import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { buildServer } from "../src/features/server/fastifiy.ts";

// UC-002 (web): CORS solo para los orígenes de CORS_ORIGINS.

const preflight = async (origin: string) => {
  const server = buildServer();
  const response = await server.inject({
    method: "OPTIONS",
    url: "/auth/login",
    headers: { origin, "access-control-request-method": "POST" },
  });
  await server.close();
  return response;
};

describe("CORS", () => {
  const original = process.env.CORS_ORIGINS;
  afterEach(() => {
    if (original === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = original;
  });

  it("permite un origen listado", async () => {
    process.env.CORS_ORIGINS = "http://localhost:5173, https://panel.example.test";
    const response = await preflight("http://localhost:5173");
    assert.equal(response.statusCode, 204);
    assert.equal(response.headers["access-control-allow-origin"], "http://localhost:5173");
  });

  it("no autoriza un origen que no está listado", async () => {
    process.env.CORS_ORIGINS = "http://localhost:5173";
    const response = await preflight("http://evil.example.test");
    assert.equal(response.headers["access-control-allow-origin"], undefined);
  });

  it("sin CORS_ORIGINS no habilita nada", async () => {
    process.env.CORS_ORIGINS = "";
    const response = await preflight("http://localhost:5173");
    assert.equal(response.headers["access-control-allow-origin"], undefined);
  });
});

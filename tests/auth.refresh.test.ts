import "./support/env.ts"; // debe ir primero: fija JWT_SECRET antes de cargar el servidor
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import jwt from "jsonwebtoken";
import AuthUseCase from "../src/core/application/usecases/auth/auth_use-case.ts";
import type { IAuthRepo } from "../src/core/application/repositories/repos/auth_repo.ts";
import { User, type IUser } from "../src/core/models/user.ts";
import {
  JwtService,
  SESSION_DURATION,
} from "../src/features/external/services/tokenService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import { MEMBER_UUID, stillAdmins } from "./support/fakes.ts";

// Renovación de sesión: el token dura 21 días y se renueva (POST /auth/refresh)
// cada vez que el usuario abre la app.

const DAY_SECONDS = 24 * 60 * 60;

class FakeAuthRepo implements Partial<IAuthRepo> {
  user: IUser | null = new User(
    MEMBER_UUID,
    "123456",
    "Ana",
    "Pérez",
    "López",
    "ana@example.test",
    new Date("2026-09-01T00:00:00Z"),
  );
  roles: string[] | null = ["Member"];
  typeID: number | null = 2;
  groupID: number | null = 5;

  async findByUUID(): Promise<IUser | null> {
    return this.user;
  }
  async ensureMemberAccess() {}
  async getUserRoles() {
    return this.roles;
  }
  async getMemberType() {
    return this.typeID;
  }
  async getMemberGroupID() {
    return this.groupID;
  }
}

function useCaseWith(repo: FakeAuthRepo) {
  return new AuthUseCase(
    repo as unknown as IAuthRepo,
    { hash: async (v: string) => v, compare: async () => true },
    new JwtService(),
  );
}

describe("duración de la sesión", () => {
  it("el token dura 21 días (3 semanas)", async () => {
    assert.equal(SESSION_DURATION, "21d");
    const token = await new JwtService().generate({ user: { userUUID: "x" } });
    const claims = jwt.decode(token) as { iat: number; exp: number };
    assert.equal(claims.exp - claims.iat, 21 * DAY_SECONDS);
  });
});

describe("AuthUseCase.refreshSession", () => {
  it("emite un token nuevo y vigente con los datos del usuario", async () => {
    const token = await useCaseWith(new FakeAuthRepo()).refreshSession(
      MEMBER_UUID,
    );
    const claims = jwt.verify(
      token,
      process.env.JWT_SECRET as string,
    ) as Record<string, any>;

    assert.equal(claims.user.userUUID, MEMBER_UUID);
    assert.equal(claims.user.email, "ana@example.test");
    assert.deepEqual(claims.roles, ["Member"]);
    assert.equal(claims.typeID, 2);
    assert.equal(claims.groupID, 5);
    assert.equal(claims.exp - claims.iat, 21 * DAY_SECONDS);
  });

  it("toma los roles de la base de datos, no del token anterior", async () => {
    const repo = new FakeAuthRepo();
    repo.roles = ["Member"]; // ya no es administrador
    const token = await useCaseWith(repo).refreshSession(MEMBER_UUID);
    const claims = jwt.decode(token) as { roles: string[] };
    assert.ok(!claims.roles.includes("Admin"));
  });

  it("no renueva la sesión de una cuenta que ya no existe", async () => {
    const repo = new FakeAuthRepo();
    repo.user = null;
    await assert.rejects(
      useCaseWith(repo).refreshSession(MEMBER_UUID),
      /cannot be renewed/,
    );
  });
});

describe("POST /auth/refresh", () => {
  it("exige un token: sin sesión responde 401", async () => {
    const server = buildServer({ adminRoles: stillAdmins });
    const response = await server.inject({
      method: "POST",
      url: "/auth/refresh",
    });
    assert.equal(response.statusCode, 401);
    await server.close();
  });

  it("no renueva un token inválido o caducado (401)", async () => {
    const server = buildServer({ adminRoles: stillAdmins });
    const expired = jwt.sign(
      { user: { userUUID: MEMBER_UUID, userCode: "1", email: "a@b.c" } },
      process.env.JWT_SECRET as string,
      { expiresIn: -60 },
    );
    for (const token of ["basura", expired]) {
      const response = await server.inject({
        method: "POST",
        url: "/auth/refresh",
        headers: { authorization: `Bearer ${token}` },
      });
      assert.equal(response.statusCode, 401, token.slice(0, 12));
    }
    await server.close();
  });
});

import "./support/env.ts"; // debe ir primero: fija JWT_SECRET y OTP_* antes de cargar el servidor
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildServer } from "../src/features/server/fastifiy.ts";
import {
  LOGIN_LIMITS,
  LoginRateLimiter,
} from "../src/features/server/middleware/loginRateLimit.ts";

// Límite de intentos fallidos de inicio de sesión.

const MINUTE = 60_000;
const GOOD = "Clave-Buena1";
const BAD = "otra";

function setup() {
  const clock = { time: 1_000_000 };
  const state = { checked: 0, down: false };
  const server = buildServer({
    auth: {
      login: {
        async login(_input: string, password: string) {
          state.checked++;
          if (state.down) throw new Error("database down");
          if (password !== GOOD) throw new Error("Invalid credentials");
          return "token";
        },
      },
      loginLimits: new LoginRateLimiter({ now: () => clock.time, trustProxy: false }),
    },
  });
  const login = (input: string, password: string, ip = "10.0.0.1") =>
    server.inject({ method: "POST", url: "/auth/login", payload: { input, password }, remoteAddress: ip });

  return { clock, state, login };
}

async function repeat(times: number, request: (index: number) => PromiseLike<{ statusCode: number }>) {
  const statuses = new Set<number>();
  for (let index = 0; index < times; index++) statuses.add((await request(index)).statusCode);
  return [...statuses];
}

const PAIR = LOGIN_LIMITS.perAccountAndIp.max;

describe("inicio de sesión: límite de intentos", () => {
  it("tras demasiados fallos no revisa la contraseña, ni siquiera la correcta", async () => {
    const { state, login } = setup();
    assert.deepEqual(await repeat(PAIR, () => login("090019", BAD)), [401]);

    const blocked = await login("090019", GOOD);
    assert.equal(blocked.statusCode, 429);
    assert.deepEqual(blocked.json(), { error: "Too many requests", retryAfter: 900 });
    assert.equal(state.checked, PAIR);
  });

  it("pasada la ventana se puede volver a intentar", async () => {
    const { clock, login } = setup();
    await repeat(PAIR + 3, () => login("090019", BAD));
    clock.time += 15 * MINUTE;
    assert.equal((await login("090019", GOOD)).statusCode, 200);
  });

  it("mandar muchos intentos a la vez no se salta el límite", async () => {
    const { state, login } = setup();
    const results = await Promise.all(Array.from({ length: PAIR * 3 }, () => login("090019", BAD)));
    assert.equal(results.filter((r) => r.statusCode === 429).length, PAIR * 2);
    assert.equal(state.checked, PAIR);
  });

  it("iniciar sesión bien no gasta intentos y olvida los fallos", async () => {
    const { login } = setup();
    assert.deepEqual(await repeat(LOGIN_LIMITS.perIp.max + 20, () => login("090019", GOOD)), [200]);

    await repeat(PAIR - 1, () => login("090019", BAD));
    assert.equal((await login("090019", GOOD)).statusCode, 200);
    assert.deepEqual(await repeat(PAIR, () => login("090019", BAD)), [401]);
  });

  it("los fallos desde otra dirección no dejan fuera al dueño de la cuenta", async () => {
    const { login } = setup();
    await repeat(PAIR + 5, () => login("090019", BAD, "10.9.9.9"));
    assert.equal((await login("090019", GOOD)).statusCode, 200);
  });

  it("frena los intentos repartidos entre direcciones", async () => {
    const { login } = setup();
    await repeat(LOGIN_LIMITS.perAccount.max, (i) => login("090019", BAD, `10.1.0.${i}`));
    assert.equal((await login("090019", BAD, "10.2.0.1")).statusCode, 429);
  });

  it("frena a quien prueba muchas cuentas desde una dirección", async () => {
    const { login } = setup();
    assert.deepEqual(await repeat(LOGIN_LIMITS.perIp.max, (i) => login(`u${i}`, BAD)), [401]);
    assert.equal((await login("nueva", BAD)).statusCode, 429);
    assert.equal((await login("nueva", BAD, "10.0.0.2")).statusCode, 401);
  });

  it("mayúsculas y espacios no abren un contador nuevo", async () => {
    const { login } = setup();
    await repeat(PAIR, () => login("ana@ulv.edu.mx", BAD));
    assert.equal((await login(" ANA@ulv.edu.mx ", BAD)).statusCode, 429);
  });

  it("un fallo del servidor no cuenta como intento", async () => {
    const { state, login } = setup();
    state.down = true;
    assert.deepEqual(await repeat(PAIR + 5, () => login("090019", GOOD)), [500]);
    state.down = false;
    assert.equal((await login("090019", GOOD)).statusCode, 200);
  });
});

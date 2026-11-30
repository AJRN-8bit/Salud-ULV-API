import "./support/env.ts"; // debe ir primero: fija JWT_SECRET y OTP_* antes de cargar el servidor
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OtpService } from "../src/features/external/services/otpService.ts";
import { buildServer } from "../src/features/server/fastifiy.ts";
import {
  OTP_LIMITS,
  OtpRateLimiter,
} from "../src/features/server/middleware/otpRateLimit.ts";

// Límite de envíos y verificaciones del código por correo.

const MINUTE = 60_000;

class FakeOtp {
  sent: string[] = [];
  checked = 0;
  failing = false;

  async send(email: string) {
    if (this.failing) throw new Error("provider down");
    this.sent.push(email);
  }
  async verify(_email: string, otp: string) {
    if (this.failing) throw new Error("provider down");
    this.checked++;
    return otp === "1234";
  }
  issueVerificationReceipt() {
    return "constancia";
  }
}

function setup(trustProxy = false) {
  const otp = new FakeOtp();
  const clock = { time: 1_000_000 };
  const server = buildServer({
    auth: {
      otp: otp as unknown as OtpService,
      otpLimits: new OtpRateLimiter({ now: () => clock.time, trustProxy }),
    },
  });
  const send = (email: string, headers: Record<string, string> = {}, ip = "10.0.0.1") =>
    server.inject({ method: "POST", url: "/auth/otp/send", payload: { email }, headers, remoteAddress: ip });
  const verify = (email: string, code: string) =>
    server.inject({ method: "POST", url: "/auth/otp/verify", payload: { email, otp: code } });

  return { otp, clock, send, verify };
}

async function repeat(times: number, request: (index: number) => PromiseLike<{ statusCode: number }>) {
  const statuses = new Set<number>();
  for (let index = 0; index < times; index++) statuses.add((await request(index)).statusCode);
  return [...statuses];
}

describe("OTP: límite de envíos", () => {
  it("al pasar el máximo por correo responde 429 con la espera y no llama al proveedor", async () => {
    const { otp, clock, send } = setup();
    assert.deepEqual(await repeat(OTP_LIMITS.sendPerEmail.max, () => send("ana@ulv.edu.mx")), [202]);

    clock.time += 5 * MINUTE;
    const blocked = await send("ana@ulv.edu.mx");
    assert.equal(blocked.statusCode, 429);
    assert.deepEqual(blocked.json(), { error: "Too many requests", retryAfter: 600 });
    assert.equal(blocked.headers["retry-after"], "600");
    assert.equal(otp.sent.length, OTP_LIMITS.sendPerEmail.max);

    // Otra persona no se ve afectada.
    assert.equal((await send("luis@ulv.edu.mx")).statusCode, 202);
  });

  it("pasada la ventana se puede volver a pedir, y los rechazos no alargan la espera", async () => {
    const { clock, send } = setup();
    await repeat(OTP_LIMITS.sendPerEmail.max, () => send("ana@ulv.edu.mx"));
    await repeat(10, () => send("ana@ulv.edu.mx"));

    clock.time += 15 * MINUTE;
    assert.equal((await send("ana@ulv.edu.mx")).statusCode, 202);
  });

  it("mayúsculas en el correo no abren un contador nuevo", async () => {
    const { send } = setup();
    await repeat(OTP_LIMITS.sendPerEmail.max, () => send("ana@ulv.edu.mx"));
    assert.equal((await send("ANA@ULV.edu.mx")).statusCode, 429);
  });

  it("hay un máximo diario por correo", async () => {
    const { otp, clock, send } = setup();
    for (let index = 0; index < OTP_LIMITS.sendPerEmailDaily.max; index++) {
      assert.equal((await send("ana@ulv.edu.mx")).statusCode, 202);
      clock.time += 16 * MINUTE;
    }
    assert.equal((await send("ana@ulv.edu.mx")).statusCode, 429);
    assert.equal(otp.sent.length, OTP_LIMITS.sendPerEmailDaily.max);
  });

  it("un fallo del proveedor no se le cuenta a la persona", async () => {
    const { otp, send } = setup();
    otp.failing = true;
    assert.deepEqual(await repeat(OTP_LIMITS.sendPerEmail.max + 2, () => send("ana@ulv.edu.mx")), [502]);

    otp.failing = false;
    assert.equal((await send("ana@ulv.edu.mx")).statusCode, 202);
  });

  it("un correo inválido responde 400 y no se cuenta", async () => {
    const { send } = setup();
    assert.deepEqual(await repeat(OTP_LIMITS.sendPerIp.max + 1, () => send("mal")), [400]);
    assert.equal((await send("ana@ulv.edu.mx")).statusCode, 202);
  });

  it("limita por dirección aunque se cambie de correo", async () => {
    const { send } = setup();
    assert.deepEqual(await repeat(OTP_LIMITS.sendPerIp.max, (i) => send(`u${i}@ulv.edu.mx`)), [202]);
    assert.equal((await send("otro@ulv.edu.mx")).statusCode, 429);
    assert.equal((await send("otro@ulv.edu.mx", {}, "10.0.0.2")).statusCode, 202);
  });

  it("con proxy de confianza usa la dirección que agrega el proxy, no la que invente el cliente", async () => {
    const { send } = setup(true);
    const from = (i: number, real: string) => send(`u${i}@ulv.edu.mx`, { "x-forwarded-for": `1.2.3.${i}, ${real}` });

    await repeat(OTP_LIMITS.sendPerIp.max, (i) => from(i, "200.0.0.1"));
    assert.equal((await from(900, "200.0.0.1")).statusCode, 429);
    assert.equal((await from(901, "200.0.0.2")).statusCode, 202);
  });

  it("con un proxy sin TRUST_PROXY no se bloquea a todos juntos por la IP del proxy", async () => {
    const { send } = setup(false);
    const statuses = await repeat(OTP_LIMITS.sendPerIp.max + 5, (i) =>
      send(`u${i}@ulv.edu.mx`, { "x-forwarded-for": "200.0.0.1" }),
    );
    assert.deepEqual(statuses, [202]);
  });
});

describe("OTP: límite de verificaciones", () => {
  it("al pasar los intentos no se sigue probando códigos", async () => {
    const { otp, verify } = setup();
    assert.deepEqual(await repeat(OTP_LIMITS.verifyPerEmail.max, () => verify("ana@ulv.edu.mx", "0000")), [401]);

    // Ni siquiera el código correcto, hasta que pase la espera.
    assert.equal((await verify("ana@ulv.edu.mx", "1234")).statusCode, 429);
    assert.equal(otp.checked, OTP_LIMITS.verifyPerEmail.max);
  });

  it("un código correcto reinicia la cuenta de intentos", async () => {
    const { verify } = setup();
    await repeat(OTP_LIMITS.verifyPerEmail.max - 1, () => verify("ana@ulv.edu.mx", "0000"));
    assert.equal((await verify("ana@ulv.edu.mx", "1234")).statusCode, 200);
    assert.deepEqual(await repeat(OTP_LIMITS.verifyPerEmail.max, () => verify("ana@ulv.edu.mx", "0000")), [401]);
  });

  it("un fallo del proveedor no gasta intentos", async () => {
    const { otp, verify } = setup();
    otp.failing = true;
    assert.deepEqual(await repeat(OTP_LIMITS.verifyPerEmail.max + 2, () => verify("ana@ulv.edu.mx", "1234")), [502]);
    otp.failing = false;
    assert.equal((await verify("ana@ulv.edu.mx", "1234")).statusCode, 200);
  });
});

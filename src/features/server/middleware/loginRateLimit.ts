// Límite de intentos de inicio de sesión (POST /auth/login): sin él se pueden
// probar contraseñas sin freno.
//
// Solo cuentan los intentos fallidos. Se cuenta ANTES de revisar la contraseña
// (así no sirve mandar muchos a la vez) y se descuenta si la sesión se abre.

import type { FastifyRequest } from "fastify";
import {
  MINUTE,
  SlidingWindow,
  clientAddress,
  identifierKey,
  trustsProxy,
  type RateLimiterOptions,
  type Rule,
} from "./rateLimit.ts";

// El límite corto es por cuenta Y dirección: así otra persona que se equivoque a
// propósito desde otro lugar no deja fuera al dueño de la cuenta. El de la cuenta
// frena los intentos repartidos entre direcciones y el de la IP, a quien prueba
// muchas cuentas (amplio, porque la universidad puede salir por una sola IP).
export const LOGIN_LIMITS = {
  perAccountAndIp: { max: 10, windowMs: 15 * MINUTE },
  perAccount: { max: 50, windowMs: 15 * MINUTE },
  perIp: { max: 100, windowMs: 15 * MINUTE },
} satisfies Record<string, Rule>;

export class LoginRateLimiter {
  private readonly window: SlidingWindow;
  private readonly trustProxy: boolean;

  constructor(options: RateLimiterOptions = {}) {
    this.window = new SlidingWindow(options.now ?? Date.now);
    this.trustProxy = trustsProxy(options);
  }

  // `input` es el correo o la matrícula. Devuelve 0 o los segundos de espera.
  take(request: FastifyRequest, input: string): number {
    const { pair, account, address } = this.keys(request, input);
    return this.window.take([
      { key: pair, rule: LOGIN_LIMITS.perAccountAndIp },
      { key: account, rule: LOGIN_LIMITS.perAccount },
      ...(address ? [{ key: address, rule: LOGIN_LIMITS.perIp }] : []),
    ]);
  }

  // Sesión abierta: se olvidan los fallos de la cuenta y no se gasta el de la IP.
  succeeded(request: FastifyRequest, input: string): void {
    const { pair, account, address } = this.keys(request, input);
    this.window.reset(pair);
    this.window.reset(account);
    if (address) this.window.release(address);
  }

  // Falló el servidor, no la contraseña: el intento no se cuenta.
  serverFailed(request: FastifyRequest, input: string): void {
    const { pair, account, address } = this.keys(request, input);
    this.window.release(pair);
    this.window.release(account);
    if (address) this.window.release(address);
  }

  private keys(request: FastifyRequest, input: string) {
    const id = identifierKey(input);
    const ip = clientAddress(request, this.trustProxy);
    return {
      pair: `login:${id}|${ip ?? ""}`,
      account: `login-account:${id}`,
      address: ip ? `login-ip:${ip}` : null,
    };
  }
}

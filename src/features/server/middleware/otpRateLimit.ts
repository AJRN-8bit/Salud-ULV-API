// Límite de envíos y verificaciones del código por correo (POST /auth/otp/*).
// Las rutas son públicas: sin límite se puede llenar de correos a una persona o
// probar códigos de 4 dígitos hasta acertar.

import type { FastifyRequest } from "fastify";
import {
  MINUTE,
  SlidingWindow,
  clientAddress,
  identifierKey,
  trustsProxy,
  type Check,
  type RateLimiterOptions,
  type Rule,
} from "./rateLimit.ts";

const DAY = 24 * 60 * MINUTE;

// El límite por IP es amplio porque en la universidad muchas personas pueden
// salir por la misma dirección (por ejemplo, un grupo que se registra a la vez).
export const OTP_LIMITS = {
  sendPerEmail: { max: 5, windowMs: 15 * MINUTE },
  sendPerEmailDaily: { max: 15, windowMs: DAY },
  sendPerIp: { max: 100, windowMs: 15 * MINUTE },
  verifyPerEmail: { max: 10, windowMs: 15 * MINUTE },
  verifyPerIp: { max: 300, windowMs: 15 * MINUTE },
} satisfies Record<string, Rule>;

export class OtpRateLimiter {
  private readonly window: SlidingWindow;
  private readonly trustProxy: boolean;

  constructor(options: RateLimiterOptions = {}) {
    this.window = new SlidingWindow(options.now ?? Date.now);
    this.trustProxy = trustsProxy(options);
  }

  takeSend(request: FastifyRequest, email: string): number {
    const id = identifierKey(email);
    return this.window.take([
      { key: `send:${id}`, rule: OTP_LIMITS.sendPerEmail },
      { key: `send-day:${id}`, rule: OTP_LIMITS.sendPerEmailDaily },
      ...this.byAddress(request, "send-ip", OTP_LIMITS.sendPerIp),
    ]);
  }

  // El proveedor no pudo enviar: no se le cuenta a la persona. El contador por IP
  // se conserva, para que provocar fallos no permita insistir sin límite.
  sendFailed(email: string): void {
    const id = identifierKey(email);
    this.window.release(`send:${id}`);
    this.window.release(`send-day:${id}`);
  }

  takeVerify(request: FastifyRequest, email: string): number {
    return this.window.take([
      { key: `verify:${identifierKey(email)}`, rule: OTP_LIMITS.verifyPerEmail },
      ...this.byAddress(request, "verify-ip", OTP_LIMITS.verifyPerIp),
    ]);
  }

  verifyFailed(email: string): void {
    this.window.release(`verify:${identifierKey(email)}`);
  }

  verifySucceeded(email: string): void {
    this.window.reset(`verify:${identifierKey(email)}`);
  }

  private byAddress(request: FastifyRequest, prefix: string, rule: Rule): Check[] {
    const address = clientAddress(request, this.trustProxy);
    return address ? [{ key: `${prefix}:${address}`, rule }] : [];
  }
}

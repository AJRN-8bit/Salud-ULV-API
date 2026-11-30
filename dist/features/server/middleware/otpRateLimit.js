"use strict";
// Límite de envíos y verificaciones del código por correo (POST /auth/otp/*).
// Las rutas son públicas: sin límite se puede llenar de correos a una persona o
// probar códigos de 4 dígitos hasta acertar.
Object.defineProperty(exports, "__esModule", { value: true });
exports.OtpRateLimiter = exports.OTP_LIMITS = void 0;
const rateLimit_ts_1 = require("./rateLimit.js");
const DAY = 24 * 60 * rateLimit_ts_1.MINUTE;
// El límite por IP es amplio porque en la universidad muchas personas pueden
// salir por la misma dirección (por ejemplo, un grupo que se registra a la vez).
exports.OTP_LIMITS = {
    sendPerEmail: { max: 5, windowMs: 15 * rateLimit_ts_1.MINUTE },
    sendPerEmailDaily: { max: 15, windowMs: DAY },
    sendPerIp: { max: 100, windowMs: 15 * rateLimit_ts_1.MINUTE },
    verifyPerEmail: { max: 10, windowMs: 15 * rateLimit_ts_1.MINUTE },
    verifyPerIp: { max: 300, windowMs: 15 * rateLimit_ts_1.MINUTE },
};
class OtpRateLimiter {
    window;
    trustProxy;
    constructor(options = {}) {
        this.window = new rateLimit_ts_1.SlidingWindow(options.now ?? Date.now);
        this.trustProxy = (0, rateLimit_ts_1.trustsProxy)(options);
    }
    takeSend(request, email) {
        const id = (0, rateLimit_ts_1.identifierKey)(email);
        return this.window.take([
            { key: `send:${id}`, rule: exports.OTP_LIMITS.sendPerEmail },
            { key: `send-day:${id}`, rule: exports.OTP_LIMITS.sendPerEmailDaily },
            ...this.byAddress(request, "send-ip", exports.OTP_LIMITS.sendPerIp),
        ]);
    }
    // El proveedor no pudo enviar: no se le cuenta a la persona. El contador por IP
    // se conserva, para que provocar fallos no permita insistir sin límite.
    sendFailed(email) {
        const id = (0, rateLimit_ts_1.identifierKey)(email);
        this.window.release(`send:${id}`);
        this.window.release(`send-day:${id}`);
    }
    takeVerify(request, email) {
        return this.window.take([
            { key: `verify:${(0, rateLimit_ts_1.identifierKey)(email)}`, rule: exports.OTP_LIMITS.verifyPerEmail },
            ...this.byAddress(request, "verify-ip", exports.OTP_LIMITS.verifyPerIp),
        ]);
    }
    verifyFailed(email) {
        this.window.release(`verify:${(0, rateLimit_ts_1.identifierKey)(email)}`);
    }
    verifySucceeded(email) {
        this.window.reset(`verify:${(0, rateLimit_ts_1.identifierKey)(email)}`);
    }
    byAddress(request, prefix, rule) {
        const address = (0, rateLimit_ts_1.clientAddress)(request, this.trustProxy);
        return address ? [{ key: `${prefix}:${address}`, rule }] : [];
    }
}
exports.OtpRateLimiter = OtpRateLimiter;
//# sourceMappingURL=otpRateLimit.js.map
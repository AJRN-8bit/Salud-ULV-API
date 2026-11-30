"use strict";
// Límite de intentos de inicio de sesión (POST /auth/login): sin él se pueden
// probar contraseñas sin freno.
//
// Solo cuentan los intentos fallidos. Se cuenta ANTES de revisar la contraseña
// (así no sirve mandar muchos a la vez) y se descuenta si la sesión se abre.
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoginRateLimiter = exports.LOGIN_LIMITS = void 0;
const rateLimit_ts_1 = require("./rateLimit.js");
// El límite corto es por cuenta Y dirección: así otra persona que se equivoque a
// propósito desde otro lugar no deja fuera al dueño de la cuenta. El de la cuenta
// frena los intentos repartidos entre direcciones y el de la IP, a quien prueba
// muchas cuentas (amplio, porque la universidad puede salir por una sola IP).
exports.LOGIN_LIMITS = {
    perAccountAndIp: { max: 10, windowMs: 15 * rateLimit_ts_1.MINUTE },
    perAccount: { max: 50, windowMs: 15 * rateLimit_ts_1.MINUTE },
    perIp: { max: 100, windowMs: 15 * rateLimit_ts_1.MINUTE },
};
class LoginRateLimiter {
    window;
    trustProxy;
    constructor(options = {}) {
        this.window = new rateLimit_ts_1.SlidingWindow(options.now ?? Date.now);
        this.trustProxy = (0, rateLimit_ts_1.trustsProxy)(options);
    }
    // `input` es el correo o la matrícula. Devuelve 0 o los segundos de espera.
    take(request, input) {
        const { pair, account, address } = this.keys(request, input);
        return this.window.take([
            { key: pair, rule: exports.LOGIN_LIMITS.perAccountAndIp },
            { key: account, rule: exports.LOGIN_LIMITS.perAccount },
            ...(address ? [{ key: address, rule: exports.LOGIN_LIMITS.perIp }] : []),
        ]);
    }
    // Sesión abierta: se olvidan los fallos de la cuenta y no se gasta el de la IP.
    succeeded(request, input) {
        const { pair, account, address } = this.keys(request, input);
        this.window.reset(pair);
        this.window.reset(account);
        if (address)
            this.window.release(address);
    }
    // Falló el servidor, no la contraseña: el intento no se cuenta.
    serverFailed(request, input) {
        const { pair, account, address } = this.keys(request, input);
        this.window.release(pair);
        this.window.release(account);
        if (address)
            this.window.release(address);
    }
    keys(request, input) {
        const id = (0, rateLimit_ts_1.identifierKey)(input);
        const ip = (0, rateLimit_ts_1.clientAddress)(request, this.trustProxy);
        return {
            pair: `login:${id}|${ip ?? ""}`,
            account: `login-account:${id}`,
            address: ip ? `login-ip:${ip}` : null,
        };
    }
}
exports.LoginRateLimiter = LoginRateLimiter;
//# sourceMappingURL=loginRateLimit.js.map
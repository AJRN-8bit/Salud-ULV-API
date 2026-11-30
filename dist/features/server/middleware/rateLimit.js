"use strict";
// Piezas comunes de los límites de peticiones (código por correo e inicio de sesión).
//
// Los contadores viven en memoria: se reinician con la API y no se comparten si
// algún día se ejecutan varias instancias.
Object.defineProperty(exports, "__esModule", { value: true });
exports.identifierKey = exports.trustsProxy = exports.SlidingWindow = exports.MINUTE = void 0;
exports.clientAddress = clientAddress;
exports.tooManyRequests = tooManyRequests;
const auth_use_case_ts_1 = require("../../../core/application/usecases/auth/auth_use-case.js");
exports.MINUTE = 60_000;
// Ventana deslizante: guarda la hora de cada intento aceptado.
class SlidingWindow {
    hits = new Map();
    sweptAt = 0;
    now;
    constructor(now) {
        this.now = now;
    }
    // Devuelve 0 si se permite (y lo cuenta), o los segundos que hay que esperar.
    // Un intento rechazado no se cuenta, así la espera no se alarga sola.
    take(checks) {
        const now = this.now();
        this.sweep(now);
        let waitMs = 0;
        for (const { key, rule } of checks) {
            const times = this.recent(key, rule.windowMs, now);
            if (times.length >= rule.max) {
                waitMs = Math.max(waitMs, times[0] + rule.windowMs - now);
            }
        }
        if (waitMs > 0)
            return Math.ceil(waitMs / 1000);
        for (const { key, rule } of checks) {
            const times = this.recent(key, rule.windowMs, now);
            times.push(now);
            this.hits.set(key, { times, windowMs: rule.windowMs });
        }
        return 0;
    }
    // Descuenta el último intento.
    release(key) {
        this.hits.get(key)?.times.pop();
    }
    reset(key) {
        this.hits.delete(key);
    }
    recent(key, windowMs, now) {
        return (this.hits.get(key)?.times ?? []).filter((time) => time > now - windowMs);
    }
    // Una vez por minuto se borra lo vencido, para que la memoria no crezca.
    sweep(now) {
        if (now - this.sweptAt < exports.MINUTE)
            return;
        this.sweptAt = now;
        for (const [key, { times, windowMs }] of this.hits) {
            if (times.every((time) => time <= now - windowMs))
                this.hits.delete(key);
        }
    }
}
exports.SlidingWindow = SlidingWindow;
// Dirección de quien hace la petición, o null si no se puede saber.
// Detrás de un proxy (CapRover usa nginx) request.ip sería la del proxy y todos
// compartirían un mismo límite. Con TRUST_PROXY=true se usa la ÚLTIMA dirección
// de X-Forwarded-For, que es la que agrega el proxy (las anteriores las puede
// inventar el cliente). Con proxy sin TRUST_PROXY no se limita por IP.
function clientAddress(request, trustProxy) {
    const header = request.headers["x-forwarded-for"];
    const forwarded = (Array.isArray(header) ? header.join(",") : header)
        ?.split(",")
        .map((part) => part.trim())
        .filter(Boolean);
    if (!forwarded?.length)
        return request.socket.remoteAddress ?? null;
    return trustProxy ? forwarded[forwarded.length - 1] : null;
}
const trustsProxy = (options) => options.trustProxy ?? process.env.TRUST_PROXY === "true";
exports.trustsProxy = trustsProxy;
// El mismo correo o matrícula escrito de otra forma usa el mismo contador.
const identifierKey = (value) => (0, auth_use_case_ts_1.normalizeIdentifier)(value).toLowerCase();
exports.identifierKey = identifierKey;
// 429 con la espera en segundos, en el cuerpo y en Retry-After. No se registran datos.
function tooManyRequests(request, reply, retryAfter) {
    request.log.warn({ retryAfter }, "Rate limit reached");
    return reply
        .header("Retry-After", retryAfter)
        .status(429)
        .send({ error: "Too many requests", retryAfter });
}
//# sourceMappingURL=rateLimit.js.map
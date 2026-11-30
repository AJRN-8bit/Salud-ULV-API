"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JwtService = exports.SESSION_DURATION = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const environment_ts_1 = require("./environment.js");
// Cambio de sesión: el token dura 3 semanas (antes 7 días). La app lo renueva
// cada vez que el usuario abre la app (POST /auth/refresh), así que en la
// práctica son 3 semanas de inactividad.
exports.SESSION_DURATION = "21d";
class JwtService {
    secret = (0, environment_ts_1.requireEnvironment)("JWT_SECRET");
    async generate(payload) {
        return jsonwebtoken_1.default.sign(payload, this.secret, { expiresIn: exports.SESSION_DURATION });
    }
    async verify(token) {
        return jsonwebtoken_1.default.verify(token, this.secret);
    }
}
exports.JwtService = JwtService;
//# sourceMappingURL=tokenService.js.map
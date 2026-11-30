import type { ITokenService } from "../../../core/application/repositories/services/tokenService_repo.ts";
import jwt from "jsonwebtoken";
import { requireEnvironment } from "./environment.ts";

// Cambio de sesión: el token dura 3 semanas (antes 7 días). La app lo renueva
// cada vez que el usuario abre la app (POST /auth/refresh), así que en la
// práctica son 3 semanas de inactividad.
export const SESSION_DURATION = "21d";

export class JwtService implements ITokenService {
  private readonly secret = requireEnvironment("JWT_SECRET");

  async generate(payload: object) {
    return jwt.sign(payload, this.secret, { expiresIn: SESSION_DURATION });
  }

  async verify(token: string) {
    return jwt.verify(token, this.secret);
  }
}

import { requireEnvironment } from "./environment.ts";
import jwt from "jsonwebtoken";

type OtpLoginResponse = {
  token?: unknown;
};

// Presupuesto de tiempo de un envío. La app espera 15 s; antes la API podía
// tardar hasta 20 s (inicio de sesión 10 s + envío 10 s), la app se rendía a los
// 10 s mostrando error aunque el correo saliera después, y la persona pedía otro.
const SEND_BUDGET_MS = 12_000;
const PROVIDER_TOKEN_TTL_MS = 20 * 60 * 1000;
const RETRY_PAUSE_MS = 300;

export class OtpService {
  private readonly baseUrl = this.resolveProviderUrl();
  private readonly serviceEmail = requireEnvironment("OTP_EMAIL");
  private readonly servicePassword = requireEnvironment("OTP_PASSWORD");
  private readonly receiptSecret = requireEnvironment("JWT_SECRET");

  // Token del proveedor reutilizado entre envíos: antes cada envío iniciaba
  // sesión de nuevo (20 envíos simultáneos = 20 inicios de sesión al proveedor,
  // y un límite de peticiones allí se traducía en códigos que no llegaban).
  private providerToken: { value: string; expiresAt: number } | null = null;
  private pendingLogin: Promise<string> | null = null;

  async send(email: string): Promise<void> {
    const deadline = Date.now() + SEND_BUDGET_MS;
    let lastError: unknown;

    // Hasta dos intentos: el segundo cubre un token vencido (401/403) o un fallo
    // pasajero del proveedor (red, 5xx, 429), siempre dentro del presupuesto.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const token = await this.getProviderToken(deadline);
        const response = await fetch(`${this.baseUrl}/api/v1/otp_app`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "x-access-token": token,
          },
          body: JSON.stringify({
            email,
            subject: "Verificación de correo",
            message: "Verifica tu correo con el código de abajo",
            duration: 1,
          }),
          signal: AbortSignal.timeout(this.remaining(deadline)),
        });

        if (response.ok) return;

        if (response.status === 401 || response.status === 403) {
          this.providerToken = null; // token vencido: se pide uno nuevo
        }
        lastError = new Error(
          `OTP provider rejected send request (${response.status})`,
        );
        const transient =
          response.status === 401 ||
          response.status === 403 ||
          response.status === 429 ||
          response.status >= 500;
        if (!transient) throw lastError; // 400/404...: reintentar no cambia nada
      } catch (error) {
        lastError = error;
        if (this.isFinal(error)) throw error;
      }

      if (Date.now() + RETRY_PAUSE_MS >= deadline) break;
      await new Promise((resolve) => setTimeout(resolve, RETRY_PAUSE_MS));
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("OTP provider is unavailable");
  }

  // Un rechazo definitivo del proveedor (no transitorio) no se reintenta.
  private isFinal(error: unknown): boolean {
    return (
      error instanceof Error &&
      /rejected send request \((?!401|403|429|5\d\d)\d+\)/.test(error.message)
    );
  }

  private remaining(deadline: number): number {
    return Math.max(1_000, Math.min(6_000, deadline - Date.now()));
  }

  private async getProviderToken(deadline: number): Promise<string> {
    if (this.providerToken && this.providerToken.expiresAt > Date.now()) {
      return this.providerToken.value;
    }
    // Varios envíos a la vez comparten un solo inicio de sesión.
    this.pendingLogin ??= this.login(this.remaining(deadline))
      .then((value) => {
        this.providerToken = {
          value,
          expiresAt: Date.now() + PROVIDER_TOKEN_TTL_MS,
        };
        return value;
      })
      .finally(() => {
        this.pendingLogin = null;
      });
    return this.pendingLogin;
  }

  async verify(email: string, otp: string): Promise<boolean> {
    const response = await fetch(
      `${this.baseUrl}/api/v1/email_verification/verifyOTP`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (response.ok) return true;
    if ([400, 401, 404, 409].includes(response.status)) return false;

    throw new Error(`OTP provider verification failed (${response.status})`);
  }

  issueVerificationReceipt(email: string): string {
    return jwt.sign(
      { purpose: "email_verification", email },
      this.receiptSecret,
      { expiresIn: "10m", issuer: "salud-ulv-backend" },
    );
  }

  verifyReceipt(token: string, email: string): boolean {
    try {
      const payload = jwt.verify(token, this.receiptSecret, {
        issuer: "salud-ulv-backend",
      });
      return (
        typeof payload === "object" &&
        payload.purpose === "email_verification" &&
        payload.email === email
      );
    } catch {
      return false;
    }
  }

  private async login(timeoutMs: number): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/v1/user/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: this.serviceEmail,
        password: this.servicePassword,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      throw new Error(
        `OTP provider authentication failed (${response.status})`,
      );
    }

    const body = (await response.json()) as OtpLoginResponse;
    if (typeof body.token !== "string" || body.token.length === 0) {
      throw new Error("OTP provider returned an invalid token");
    }
    return body.token;
  }

  private resolveProviderUrl(): string {
    const value = requireEnvironment("OTP_URL").replace(/\/$/, "");
    const uri = new URL(value);
    if (process.env.NODE_ENV === "production" && uri.protocol !== "https:") {
      throw new Error("OTP_URL must use HTTPS in production");
    }
    return value;
  }
}

import type { FastifyReply, FastifyRequest } from "fastify";
import type { OtpService } from "../../external/services/otpService.ts";
import type { OtpRateLimiter } from "../middleware/otpRateLimit.ts";
import { tooManyRequests } from "../middleware/rateLimit.ts";

type EmailBody = { email?: unknown };
type VerifyBody = EmailBody & { otp?: unknown };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const sendOtpController = (service: OtpService, limits: OtpRateLimiter) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { email } = request.body as EmailBody;
    if (typeof email !== "string" || !emailPattern.test(email)) {
      return reply.status(400).send({ error: "Invalid email" });
    }

    // Se cuenta después de validar y antes de llamar al proveedor.
    const retryAfter = limits.takeSend(request, email);
    if (retryAfter > 0) return tooManyRequests(request, reply, retryAfter);

    try {
      await service.send(email);
      return reply.status(202).send({ message: "Verification code sent" });
    } catch (error) {
      limits.sendFailed(email);
      request.log.error({ err: error }, "OTP send failed");
      return reply
        .status(502)
        .send({ error: "Verification service unavailable" });
    }
  };
};

export const verifyOtpController = (service: OtpService, limits: OtpRateLimiter) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { email, otp } = request.body as VerifyBody;
    if (
      typeof email !== "string" ||
      !emailPattern.test(email) ||
      typeof otp !== "string" ||
      !/^\d{4,8}$/.test(otp)
    ) {
      return reply.status(400).send({ error: "Invalid verification data" });
    }

    const retryAfter = limits.takeVerify(request, email);
    if (retryAfter > 0) return tooManyRequests(request, reply, retryAfter);

    try {
      const verified = await service.verify(email, otp);
      if (!verified) {
        return reply.status(401).send({ verified: false });
      }
      limits.verifySucceeded(email);
      return reply.status(200).send({
        verified: true,
        verificationToken: service.issueVerificationReceipt(email),
      });
    } catch (error) {
      limits.verifyFailed(email);
      request.log.error({ err: error }, "OTP verification failed");
      return reply
        .status(502)
        .send({ error: "Verification service unavailable" });
    }
  };
};

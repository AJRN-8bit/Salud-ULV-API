"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyOtpController = exports.sendOtpController = void 0;
const rateLimit_ts_1 = require("../middleware/rateLimit.js");
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sendOtpController = (service, limits) => {
    return async (request, reply) => {
        const { email } = request.body;
        if (typeof email !== "string" || !emailPattern.test(email)) {
            return reply.status(400).send({ error: "Invalid email" });
        }
        // Se cuenta después de validar y antes de llamar al proveedor.
        const retryAfter = limits.takeSend(request, email);
        if (retryAfter > 0)
            return (0, rateLimit_ts_1.tooManyRequests)(request, reply, retryAfter);
        try {
            await service.send(email);
            return reply.status(202).send({ message: "Verification code sent" });
        }
        catch (error) {
            limits.sendFailed(email);
            request.log.error({ err: error }, "OTP send failed");
            return reply
                .status(502)
                .send({ error: "Verification service unavailable" });
        }
    };
};
exports.sendOtpController = sendOtpController;
const verifyOtpController = (service, limits) => {
    return async (request, reply) => {
        const { email, otp } = request.body;
        if (typeof email !== "string" ||
            !emailPattern.test(email) ||
            typeof otp !== "string" ||
            !/^\d{4,8}$/.test(otp)) {
            return reply.status(400).send({ error: "Invalid verification data" });
        }
        const retryAfter = limits.takeVerify(request, email);
        if (retryAfter > 0)
            return (0, rateLimit_ts_1.tooManyRequests)(request, reply, retryAfter);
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
        }
        catch (error) {
            limits.verifyFailed(email);
            request.log.error({ err: error }, "OTP verification failed");
            return reply
                .status(502)
                .send({ error: "Verification service unavailable" });
        }
    };
};
exports.verifyOtpController = verifyOtpController;
//# sourceMappingURL=otpController.js.map
"use strict";
// import type { Request, Response, NextFunction} from "express";
// import type { IRegisterAnthropometricOutPort } from "../../../../../core/userAnthropometric/ports/secondary/anthtopometricOutPorts.ts";
// import SQLRepository from "../../../out/repositories/mssql/queries/userAuthRepository.ts";
// import RegisterUserAnthropometricData from "../../../../../core/userAnthropometric/usecases/registerAnthData.ts";
// import AnthropometricSQLRepository from "../../../out/repositories/mssql/queries/userAnthropRepository.ts";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GetByUserCodeAnthroController = exports.GetAllAnthroController = exports.SaveAnthroController = void 0;
const anthropometicDto_ts_1 = require("../../DTOs/anthropometicDto.js");
// const repository = AnthropometricSQLRepository;
const SaveAnthroController = (useCase) => {
    return async (request, reply) => {
        try {
            const body = request.body;
            const data = anthropometicDto_ts_1.AnthropometricDto.fromJson({
                ...body,
                userUUID: request.authenticatedUser.userUUID,
            }).toDomain();
            // console.log(`Data received: ${data.userUUID}`);
            await useCase.execute(data);
            return reply.status(200).send({
                message: "Anthropometric data added successfully",
            });
        }
        catch (error) {
            request.log.error({ err: error }, "Saving anthropometrics failed");
            return reply.status(500).send({ error: "Internal Server Error" });
        }
    };
};
exports.SaveAnthroController = SaveAnthroController;
const GetAllAnthroController = (useCase) => {
    return async (request, reply) => {
        try {
            const result = await useCase.execute();
            const data = result?.map((item) => anthropometicDto_ts_1.AnthropometricDto.fromDomain(item).toJson());
            return reply.status(200).send({
                message: "Anthropometric Data",
                data: data,
            });
        }
        catch (error) {
            return reply.status(500).send({
                error: error instanceof Error ? error.message : "Internal Server Error",
            });
        }
    };
};
exports.GetAllAnthroController = GetAllAnthroController;
const GetByUserCodeAnthroController = (useCase) => {
    return async (request, reply) => {
        try {
            const { userCode } = request.params;
            const isSelf = request.authenticatedUser.userCode === userCode;
            const isAdmin = request.authenticatedUser.roles.includes("Admin");
            if (!isSelf && !isAdmin) {
                return reply.status(403).send({ error: "Account mismatch" });
            }
            const result = await useCase.execute(userCode);
            const data = result?.map((item) => anthropometicDto_ts_1.AnthropometricDto.fromDomain(item).toJson());
            return reply.status(200).send({
                message: "Anthropometric Data",
                data: data,
            });
        }
        catch (error) {
            return reply.status(500).send({
                error: error instanceof Error ? error.message : "Internal Server Error",
            });
        }
    };
};
exports.GetByUserCodeAnthroController = GetByUserCodeAnthroController;
//# sourceMappingURL=anthropController.js.map
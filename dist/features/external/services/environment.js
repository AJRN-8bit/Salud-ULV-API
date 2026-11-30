"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireEnvironment = requireEnvironment;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
function requireEnvironment(name) {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}
//# sourceMappingURL=environment.js.map
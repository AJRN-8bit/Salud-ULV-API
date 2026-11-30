"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
console.log("SERVER FILE LOADED");
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const authRoutes_ts_1 = require("./routes/authRoutes.js");
const anthroRoutes_ts_1 = require("./routes/anthroRoutes.js");
const server = (0, fastify_1.default)({ logger: true });
server.addHook('onSend', async (request, reply) => {
    reply.header('Access-Control-Allow-Origin', 'http://localhost:5173');
    reply.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (request.method === 'OPTIONS') {
        return reply.code(204).send();
    }
});
// server.register(groupRoutes, { prefix: '/groups' });
const port = Number(process.env.PORT) || 3080 || 3100;
const host = process.env.HOST || '127.0.0.1';
server.get('/status', async (request, reply) => {
    return {
        status: 'ok',
        version: '1.0.1',
        timestamp: new Date().toISOString(),
    };
});
const runAPI = async () => {
    console.log("runAPI CALLED, port:", port);
    try {
        await server.register(cors_1.default, { origin: true });
        await server.register(authRoutes_ts_1.authRoutes, { prefix: '/auth' });
        await server.register(anthroRoutes_ts_1.anthroRoutes, { prefix: '/anthro' });
        await server.listen({ port: port, host: '0.0.0.0' });
        console.log(`API up and running q(≧▽≦q) on http://${host}:${port}`);
    }
    catch (error) {
        console.error(error);
        process.exit(1);
    }
};
exports.default = runAPI;
//# sourceMappingURL=server.js.map
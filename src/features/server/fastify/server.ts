   console.log("SERVER FILE LOADED");
import fastify from 'fastify';
import fastifyCors from '@fastify/cors';

import { authRoutes } from './routes/authRoutes.ts';
import { anthroRoutes } from './routes/anthroRoutes.ts';


const server = fastify({ logger: true });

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

        await server.register(fastifyCors, { origin: true });
        await server.register(authRoutes, { prefix: '/auth' });
        await server.register(anthroRoutes, { prefix: '/anthro' });

        await server.listen({ port: port, host: '0.0.0.0' });
        console.log(`API up and running q(≧▽≦q) on http://${host}:${port}`);

    } catch (error) {
        console.error(error);
        process.exit(1);
    }
}


export default runAPI;

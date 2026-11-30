import sql from "mssql";
export declare class SharedConnectionPool extends sql.ConnectionPool {
    close(): Promise<void>;
    close(callback: (err?: Error) => void): void;
    /** Cierre real (apagado del servidor o pruebas). */
    shutdown(): Promise<void>;
}
export declare const database: SharedConnectionPool;
export declare const createDatabasePool: () => sql.ConnectionPool;
//# sourceMappingURL=config.d.ts.map
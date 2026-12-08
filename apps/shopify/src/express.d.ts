// Minimal types for the express 5 surface used here, because @types/express is not installed at the root.
// Delete this file once @types/express is added.
declare module "express" {
  import type { IncomingMessage, Server, ServerResponse } from "node:http";

  export type Request = IncomingMessage & {
    method: string;
    protocol: string;
    originalUrl: string;
    query: Record<string, unknown>;
    get(name: string): string | undefined;
  };
  export type Response = ServerResponse & {
    status(code: number): Response;
    json(body: unknown): Response;
    set(name: string, value: string): Response;
    set(fields: Record<string, string>): Response;
    sendStatus(code: number): Response;
  };
  export type NextFunction = (err?: unknown) => void;
  type Handler = (req: Request, res: Response, next: NextFunction) => unknown;
  type ErrorHandler = (err: Error, req: Request, res: Response, next: NextFunction) => unknown;

  export interface Express {
    use(handler: Handler): Express;
    use(handler: ErrorHandler): Express;
    get(path: string, handler: Handler): Express;
    listen(port: number, callback?: () => void): Server;
  }

  function express(): Express;
  export default express;
}

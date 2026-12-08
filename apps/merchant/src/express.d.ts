// Minimal typing for the express surface used here, because @types/express is not installed at the root.
// Delete this file once @types/express is added.
declare module "express" {
  import type { IncomingMessage, Server, ServerResponse } from "node:http";

  export type Request = IncomingMessage & { method: string; path: string };
  export type Response = ServerResponse & {
    json(body: unknown): Response;
    status(code: number): Response;
    sendStatus(code: number): Response;
  };
  export type NextFunction = (err?: unknown) => void;
  type Handler = (req: Request, res: Response, next: NextFunction) => unknown;

  export interface Express {
    use(handler: Handler): Express;
    get(path: string, handler: Handler): Express;
    listen(port: number, cb?: () => void): Server;
  }

  export default function express(): Express;
}

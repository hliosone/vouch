// Minimal types for the express 5 surface used here: @types/express is not installed. Delete once it is.
declare module "express" {
  import type { IncomingMessage, ServerResponse } from "node:http";

  export type Request = IncomingMessage & { body: unknown; method: string };
  export type Response = ServerResponse & {
    status(code: number): Response;
    json(body: unknown): Response;
    sendStatus(code: number): Response;
  };
  type Handler = (req: Request, res: Response, next: () => void) => unknown;
  type App = {
    use(handler: Handler): App;
    get(path: string, handler: Handler): App;
    post(path: string, handler: Handler): App;
    listen(port: number, callback?: () => void): unknown;
  };

  function express(): App;
  namespace express {
    function json(): Handler;
  }
  export default express;
}

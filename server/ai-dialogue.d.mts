import type { IncomingMessage, ServerResponse } from 'node:http'

export type ConnectLike = {
  use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void | Promise<void>) => unknown
}

export function attachDialogueMiddleware(middlewares: ConnectLike): void

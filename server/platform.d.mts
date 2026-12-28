import type { Connect } from 'vite'

export function attachPlatformMiddleware(middlewares: Connect.Server): void
export function auditCaseDefinition(caseDef: unknown): { errors: string[]; warnings: string[] }

import type { Desk } from "./model";
export function deviceDesk(action?: unknown, knownVersion?: number): Promise<Desk & { initialized: boolean; unchanged?: boolean }>;

import type { GenerationOutcome } from "./GenerationOutcome.js";

// One read of the engine's output. `other` keeps any line this package does not name, so an
// engine that adds a line kind is not a fault; `silent` is a read that saw nothing within its
// wait; `ended` is the end of the output, with the engine's exit code.
export type EngineEvent =
  | { readonly kind: "token"; readonly tokenId: number }
  | { readonly kind: "progress"; readonly readTokens: number; readonly totalTokens: number }
  | { readonly kind: "resume"; readonly reusedTokens: number }
  | { readonly kind: "information"; readonly values: Readonly<Record<string, string>> }
  | { readonly kind: "done"; readonly outcome: GenerationOutcome }
  | { readonly kind: "error"; readonly message: string; readonly fatal: boolean }
  | { readonly kind: "ready"; readonly maxContext: number; readonly capabilities: readonly string[] }
  | { readonly kind: "other"; readonly text: string }
  | { readonly kind: "ended"; readonly exitCode: number | null }
  | { readonly kind: "silent" };

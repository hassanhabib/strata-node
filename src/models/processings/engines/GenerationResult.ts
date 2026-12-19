import type { GenerationOutcome } from "../../foundations/engines/GenerationOutcome.js";

// A whole generation: every token id the engine wrote, and its DONE outcome.
export interface GenerationResult {
  readonly tokenIds: readonly number[];
  readonly outcome: GenerationOutcome;
}

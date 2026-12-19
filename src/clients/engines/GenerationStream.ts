import type { GenerationOutcome } from "../../models/foundations/engines/GenerationOutcome.js";

// The tokens of one generation as they arrive, and its outcome once the engine says DONE. Breaking
// out of the loop stops the engine; the outcome then settles with the reason the engine gives.
export interface GenerationStream extends AsyncIterable<number> {
  readonly outcome: Promise<GenerationOutcome>;
}

export interface GenerationResult {
  readonly tokenIds: readonly number[];
  readonly outcome: GenerationOutcome;
}

// How the next tokens are picked. Left out, the engine's own default (greedy) applies.
export interface SamplingOptions {
  readonly temperature?: number;
  readonly topP?: number;
  // The engine's sampled path keeps at most 64 candidates: 0 ("off") and wider lists ask for 64.
  readonly topK?: number;
  readonly minP?: number;
  readonly repetitionPenalty?: number;
  readonly frequencyPenalty?: number;
  readonly presencePenalty?: number;
  readonly penaltyLastN?: number;
  readonly seed?: number;
}

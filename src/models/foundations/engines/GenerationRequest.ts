import type { SamplingOptions } from "./SamplingOptions.js";

// One generation: the prompt as token ids of the engine's model, and how many tokens may follow.
// The engine reads and writes token ids, not text. Tokenizing and detokenizing are the host's,
// with the model's own tokenizer.
export interface GenerationRequest {
  readonly tokenIds: readonly number[];
  readonly maxNewTokens: number;
  readonly sampling?: SamplingOptions;
}

// How one generation is watched. Aborting the signal stops the engine at its next boundary. The
// silence limit is how long a running request may go without a line before the engine is taken
// as hung and ended; left out, the upstream server's limit applies. Progress reports how much of
// the prompt the engine has read.
export interface GenerationOptions {
  readonly signal?: AbortSignal;
  readonly silenceLimitMilliseconds?: number;
  readonly onProgress?: (readTokens: number, totalTokens: number) => void;
}

export const DEFAULT_SILENCE_LIMIT_MILLISECONDS = 300_000;

// How one generation is watched. An aborted signal stops the engine at its next boundary (STOP);
// the generation then ends with the tokens so far and the finish reason the engine gives.
// `silenceLimitMilliseconds` ends an engine that says nothing at all for that long while a
// request runs (no token, no prompt progress). A long prompt on a slow card can read for minutes
// with progress lines, which count as signs of life; left out, the upstream server's 5 minutes
// applies.
export interface GenerationOptions {
  readonly signal?: AbortSignal;
  readonly silenceLimitMilliseconds?: number;
  readonly onProgress?: (readTokens: number, totalTokens: number) => void;
}

export const DEFAULT_SILENCE_LIMIT_MILLISECONDS = 300_000;

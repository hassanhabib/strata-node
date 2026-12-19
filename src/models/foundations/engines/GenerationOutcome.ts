// The engine's DONE line: what one generation produced and how long it took. Engines add fields
// over time; the ones this package names are read by position, anything after them by key.
export interface GenerationOutcome {
  readonly generatedTokens: number;
  readonly promptTokens: number;
  readonly promptMilliseconds: number;
  readonly decodeMilliseconds: number;
  readonly finishReason: string;
  readonly draftsAccepted?: number;
  readonly draftsOffered?: number;
  readonly reusedTokens?: number;
  readonly fields: Readonly<Record<string, string>>;
}

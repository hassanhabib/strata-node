import type { EngineControl } from "../../../models/foundations/engines/EngineControl.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import type { SamplingOptions } from "../../../models/foundations/engines/SamplingOptions.js";

// The engine's line protocol on standard input and output, as the upstream server speaks it
// (terminal/serve/server.py at the pinned commit). The engine is started with `--serve`, prints
// INFO lines and then `READY <context> [capabilities]`, takes `GEN <max new> [key=value ...] <ids>`,
// answers with `PP` (prompt progress), `T <id>` per token and one `DONE` line, or an `ERR` line
// when it refuses. `STOP` ends a running generation at its next boundary, `QUIT` ends the engine.
export const SERVE_ARGUMENT = "--serve";

export function formatGenerationLine(generationRequest: GenerationRequest): string {
  const keys = formatSamplingKeys(generationRequest.sampling ?? {});

  return `GEN ${generationRequest.maxNewTokens}${keys} ${generationRequest.tokenIds.join(",")}`;
}

export function formatControlLine(engineControl: EngineControl): string {
  return engineControl === "stop" ? "STOP" : "QUIT";
}


// The keys the engine takes after GEN, each only when it changes the engine's default, the way the
// upstream server writes them.
function formatSamplingKeys(sampling: SamplingOptions): string {
  let keys = "";

  if (sampling.temperature !== undefined && sampling.temperature > 0) {
    keys += ` temperature=${formatFloat(sampling.temperature)}`;
  }

  if (sampling.topP !== undefined && sampling.topP < 1) {
    keys += ` top_p=${formatFloat(sampling.topP)}`;
  }

  if (sampling.topK !== undefined) {
    keys += ` top_k=${sampling.topK >= 1 && sampling.topK <= 64 ? sampling.topK : 64}`;
  }

  if (sampling.minP !== undefined && sampling.minP > 0) {
    keys += ` min_p=${formatFloat(sampling.minP)}`;
  }

  const repeatOn = sampling.repetitionPenalty !== undefined && sampling.repetitionPenalty !== 1;
  const frequencyOn = sampling.frequencyPenalty !== undefined && sampling.frequencyPenalty !== 0;
  const presenceOn = sampling.presencePenalty !== undefined && sampling.presencePenalty !== 0;

  if (repeatOn) {
    keys += ` penalty_repeat=${formatFloat(sampling.repetitionPenalty as number)}`;
  }

  if (frequencyOn) {
    keys += ` penalty_freq=${formatFloat(sampling.frequencyPenalty as number)}`;
  }

  if (presenceOn) {
    keys += ` penalty_present=${formatFloat(sampling.presencePenalty as number)}`;
  }

  if (repeatOn || frequencyOn || presenceOn) {
    // A penalty without a window counts over nothing: the engine's default window is 64 tokens.
    keys += ` penalty_last_n=${sampling.penaltyLastN ?? 64}`;
  }

  if (sampling.seed !== undefined && sampling.seed > 0) {
    keys += ` seed=${sampling.seed}`;
  }

  return keys;
}

// A float as Python's repr writes it, which is what the engine was tested reading: 1 is "1.0".
function formatFloat(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

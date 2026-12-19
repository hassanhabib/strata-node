import type { EngineEvent } from "../../../models/foundations/engines/EngineEvent.js";
import type { EngineControl } from "../../../models/foundations/engines/EngineControl.js";
import type { EngineSignal } from "../../../models/foundations/engines/EngineSignal.js";
import type { GenerationOutcome } from "../../../models/foundations/engines/GenerationOutcome.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import type { SamplingOptions } from "../../../models/foundations/engines/SamplingOptions.js";

// The engine's line protocol on standard input and output, as the upstream server speaks it
// (terminal/serve/server.py at the pinned commit). The engine is started with `--serve`, prints
// INFO lines and then `READY <context> [capabilities]`, takes `GEN <max new> [key=value ...] <ids>`,
// answers with `PP` (prompt progress), `T <id>` per token and one `DONE` line, or an `ERR` line
// when it refuses. `STOP` ends a running generation at its next boundary, `QUIT` ends the engine.
export const SERVE_ARGUMENT = "--serve";

// An ERR that leaves the engine unusable: it may stay alive and even print DONE, but it must not
// take another request.
export const FATAL_ERROR_PREFIXES: readonly string[] = [
  "ERR verify: timed out at layer ",
  "ERR verify batch: timed out at layer ",
  "ERR verify: an earlier window never finished",
  "ERR verify batch: an earlier window never finished",
  "ERR verify: the GPU stopped waiting",
];

export function formatGenerationLine(generationRequest: GenerationRequest): string {
  const keys = formatSamplingKeys(generationRequest.sampling ?? {});

  return `GEN ${generationRequest.maxNewTokens}${keys} ${generationRequest.tokenIds.join(",")}`;
}

export function formatControlLine(engineControl: EngineControl): string {
  return engineControl === "stop" ? "STOP" : "QUIT";
}

export function toProcessSignal(engineSignal: EngineSignal): NodeJS.Signals {
  return engineSignal === "terminate" ? "SIGTERM" : "SIGKILL";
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

export function parseEngineLine(text: string): EngineEvent {
  const line = text.replace(/\r$/, "");
  const fields = line.split(/\s+/).filter((field) => field.length > 0);
  const head = fields[0] ?? "";

  switch (head) {
    case "T": {
      const tokenId = parseInteger(fields[1]);

      return tokenId === undefined ? other(line) : { kind: "token", tokenId };
    }

    case "PP": {
      const readTokens = parseInteger(fields[1]);
      const totalTokens = parseInteger(fields[2]);

      return readTokens === undefined || totalTokens === undefined
        ? other(line)
        : { kind: "progress", readTokens, totalTokens };
    }

    case "RESUME": {
      const reusedTokens = parseInteger(fields[1]);

      return reusedTokens === undefined ? other(line) : { kind: "resume", reusedTokens };
    }

    case "INFO":
      return { kind: "information", values: parseKeyValues(fields.slice(1)) };

    case "READY": {
      const maxContext = parseInteger(fields[1]);

      return maxContext === undefined ? other(line) : { kind: "ready", maxContext, capabilities: fields.slice(2) };
    }

    case "DONE": {
      const outcome = parseDone(fields);

      return outcome === undefined ? other(line) : { kind: "done", outcome };
    }

    case "ERR":
      return {
        kind: "error",
        message: line.slice(3).trim(),
        fatal: FATAL_ERROR_PREFIXES.some((prefix) => line.startsWith(prefix)),
      };

    default:
      return other(line);
  }
}

// DONE <generated> <prompt tokens> <prompt ms> <decode ms> <finish> [<drafts accepted> <drafts
// offered> <reused> ...] [key=value ...]
function parseDone(fields: readonly string[]): GenerationOutcome | undefined {
  const generatedTokens = parseInteger(fields[1]);
  const promptTokens = parseInteger(fields[2]);
  const promptMilliseconds = parseNumber(fields[3]);
  const decodeMilliseconds = parseNumber(fields[4]);
  const finishReason = fields[5];

  if (
    generatedTokens === undefined ||
    promptTokens === undefined ||
    promptMilliseconds === undefined ||
    decodeMilliseconds === undefined ||
    finishReason === undefined
  ) {
    return undefined;
  }

  const draftsAccepted = parseInteger(fields[6]);
  const draftsOffered = parseInteger(fields[7]);
  const reusedTokens = parseInteger(fields[8]);

  return {
    generatedTokens,
    promptTokens,
    promptMilliseconds,
    decodeMilliseconds,
    finishReason,
    ...(draftsAccepted === undefined ? {} : { draftsAccepted }),
    ...(draftsOffered === undefined ? {} : { draftsOffered }),
    ...(reusedTokens === undefined ? {} : { reusedTokens }),
    fields: parseKeyValues(fields.slice(6)),
  };
}

function parseKeyValues(fields: readonly string[]): Record<string, string> {
  const values: Record<string, string> = {};

  for (const field of fields) {
    const separator = field.indexOf("=");

    if (separator > 0) {
      values[field.slice(0, separator)] = field.slice(separator + 1);
    }
  }

  return values;
}

function parseInteger(field: string | undefined): number | undefined {
  return field !== undefined && /^-?\d+$/.test(field) ? Number(field) : undefined;
}

function parseNumber(field: string | undefined): number | undefined {
  const value = Number(field);

  return field !== undefined && Number.isFinite(value) ? value : undefined;
}

function other(text: string): EngineEvent {
  return { kind: "other", text };
}

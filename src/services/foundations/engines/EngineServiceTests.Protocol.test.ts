import { describe, expect, it } from "vitest";

import { formatFloat, formatGenerationLine, formatSamplingKeys, parseEngineLine } from "./EngineService.Protocol.js";

describe("EngineService protocol", () => {
  it("ShouldFormatGreedyGenerationWithNoKeys", () => {
    expect(formatGenerationLine({ tokenIds: [1, 2, 3], maxNewTokens: 16 })).toBe("GEN 16 1,2,3");
  });

  it("ShouldWriteOnlyKeysThatChangeTheEngineDefault", () => {
    expect(formatSamplingKeys({ temperature: 0, topP: 1, minP: 0, repetitionPenalty: 1, frequencyPenalty: 0, seed: 0 })).toBe("");
  });

  it("ShouldCapTopKAtSixtyFourCandidates", () => {
    expect(formatSamplingKeys({ topK: 0 })).toBe(" top_k=64");
    expect(formatSamplingKeys({ topK: 200 })).toBe(" top_k=64");
    expect(formatSamplingKeys({ topK: 40 })).toBe(" top_k=40");
  });

  it("ShouldGiveEveryPenaltyAWindow", () => {
    expect(formatSamplingKeys({ repetitionPenalty: 1.1 })).toBe(" penalty_repeat=1.1 penalty_last_n=64");
    expect(formatSamplingKeys({ presencePenalty: 1.5, penaltyLastN: 256 })).toBe(" penalty_present=1.5 penalty_last_n=256");
  });

  it("ShouldWriteFloatsTheWayPythonDoes", () => {
    expect(formatFloat(1)).toBe("1.0");
    expect(formatFloat(0.7)).toBe("0.7");
    expect(formatSamplingKeys({ temperature: 1 })).toBe(" temperature=1.0");
  });

  it("ShouldReadDoneWithLaterFieldsByKey", () => {
    const event = parseEngineLine("DONE 12 300 90.5 240.25 length 3 5 100 9 10 2 1 0.5 300 4 chunk=512 experts_streamed=7");

    expect(event).toEqual({
      kind: "done",
      outcome: {
        generatedTokens: 12,
        promptTokens: 300,
        promptMilliseconds: 90.5,
        decodeMilliseconds: 240.25,
        finishReason: "length",
        draftsAccepted: 3,
        draftsOffered: 5,
        reusedTokens: 100,
        fields: { chunk: "512", experts_streamed: "7" },
      },
    });
  });

  it("ShouldReadFatalErrors", () => {
    expect(parseEngineLine("ERR verify: timed out at layer 31")).toEqual({
      kind: "error",
      message: "verify: timed out at layer 31",
      fatal: true,
    });

    expect(parseEngineLine("ERR GEN: unknown key foo")).toEqual({ kind: "error", message: "GEN: unknown key foo", fatal: false });
  });

  it("ShouldKeepLinesItDoesNotNameAsOther", () => {
    expect(parseEngineLine("BSTAT 1 2 3")).toEqual({ kind: "other", text: "BSTAT 1 2 3" });
    expect(parseEngineLine("T notanumber")).toEqual({ kind: "other", text: "T notanumber" });
    expect(parseEngineLine("")).toEqual({ kind: "other", text: "" });
  });

  it("ShouldReadWindowsLineEndings", () => {
    expect(parseEngineLine("T 42\r")).toEqual({ kind: "token", tokenId: 42 });
  });
});

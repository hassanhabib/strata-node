import { describe, expect, it } from "vitest";

import type { SamplingOptions } from "../../../models/foundations/engines/SamplingOptions.js";
import { createEngineServiceTests, createRandomGenerationRequest, startEngine, verifyNoOtherCalls } from "./EngineServiceTests.js";

const samplingCases: ReadonlyArray<readonly [SamplingOptions | undefined, string]> = [
  [undefined, ""],
  [{ temperature: 0, topP: 1, repetitionPenalty: 1, frequencyPenalty: 0, presencePenalty: 0, seed: 0 }, ""],
  [{ temperature: 0.7, topP: 0.9, topK: 40, minP: 0.05, seed: 7 }, " temperature=0.7 top_p=0.9 top_k=40 min_p=0.05 seed=7"],
  [{ temperature: 1, topK: 0, repetitionPenalty: 1.1 }, " temperature=1.0 top_k=64 penalty_repeat=1.1 penalty_last_n=64"],
  [{ topK: 100, frequencyPenalty: 0.5, presencePenalty: -0.5, penaltyLastN: 128 }, " top_k=64 penalty_freq=0.5 penalty_present=-0.5 penalty_last_n=128"],
];

describe("EngineService.sendGeneration", () => {
  it.each(samplingCases)("ShouldSendGeneration", async (sampling, expectedKeys) => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const randomGenerationRequest = { ...createRandomGenerationRequest(), ...(sampling === undefined ? {} : { sampling }) };
    const inputGenerationRequest = structuredClone(randomGenerationRequest);
    const expectedText = `GEN ${inputGenerationRequest.maxNewTokens}${expectedKeys} ${inputGenerationRequest.tokenIds.join(",")}\n`;
    tests.processBrokerMock.writeProcessText.mockResolvedValue();

    // when
    await tests.engineService.sendGeneration(inputGenerationRequest);

    // then
    expect(tests.processBrokerMock.writeProcessText).toHaveBeenCalledTimes(1);
    expect(tests.processBrokerMock.writeProcessText).toHaveBeenCalledWith(expectedText);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.writeProcessText]);
  });
});

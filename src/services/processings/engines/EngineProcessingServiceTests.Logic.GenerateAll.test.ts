import { describe, expect, it } from "vitest";

import type { GenerationResult } from "../../../models/processings/engines/GenerationResult.js";
import {
  createEngineProcessingServiceTests,
  createRandomGenerationOutcome,
  createRandomGenerationRequest,
  createRandomNumber,
  setEngineEvents,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.generateAll", () => {
  it("ShouldGenerateAll", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const inputGenerationRequest = createRandomGenerationRequest();
    const randomTokenIds = [createRandomNumber(), createRandomNumber(), createRandomNumber()];
    const randomOutcome = createRandomGenerationOutcome();
    const expectedGenerationResult: GenerationResult = { tokenIds: randomTokenIds, outcome: randomOutcome };
    tests.engineServiceMock.sendGeneration.mockResolvedValue();

    setEngineEvents(tests, [
      ...randomTokenIds.map((tokenId) => ({ kind: "token" as const, tokenId })),
      { kind: "done", outcome: randomOutcome },
    ]);

    // when
    const actualGenerationResult = await tests.engineProcessingService.generateAll(inputGenerationRequest);

    // then
    expect(actualGenerationResult).toEqual(expectedGenerationResult);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledWith(inputGenerationRequest);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(4);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.sendGeneration, tests.engineServiceMock.retrieveEngineEvent]);
  });
});

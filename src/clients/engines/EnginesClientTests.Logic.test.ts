import { describe, expect, it } from "vitest";

import {
  createEnginesClientTests,
  createGeneration,
  createRandomGenerationOutcome,
  createRandomGenerationRequest,
  createRandomEngineReady,
  createRandomNumber,
  readGeneration,
  verifyNoOtherCalls,
} from "./EnginesClientTests.js";

describe("EnginesClient", () => {
  it("ShouldStartEngine", async () => {
    // given
    const tests = createEnginesClientTests();
    const inputEngineStart = { executablePath: "/opt/strata/strata", arguments: ["--native", "/models/pack"] };
    const randomEngineReady = createRandomEngineReady();
    const expectedEngineReady = structuredClone(randomEngineReady);
    tests.engineProcessingServiceMock.startEngine.mockResolvedValue(randomEngineReady);

    // when
    const actualEngineReady = await tests.enginesClient.startEngine(inputEngineStart);

    // then
    expect(actualEngineReady).toEqual(expectedEngineReady);
    expect(tests.engineProcessingServiceMock.startEngine).toHaveBeenCalledWith(inputEngineStart);
    verifyNoOtherCalls(tests, [tests.engineProcessingServiceMock.startEngine]);
  });

  it("ShouldGenerate", async () => {
    // given
    const tests = createEnginesClientTests();
    const inputGenerationRequest = createRandomGenerationRequest();
    const inputGenerationOptions = { silenceLimitMilliseconds: createRandomNumber() };
    const randomTokenIds = [createRandomNumber(), createRandomNumber()];
    const randomOutcome = createRandomGenerationOutcome();
    const expectedGeneration = { tokenIds: randomTokenIds, outcome: randomOutcome };
    tests.engineProcessingServiceMock.generate.mockReturnValue(createGeneration(randomTokenIds, randomOutcome));

    // when
    const actualGeneration = await readGeneration(tests.enginesClient.generate(inputGenerationRequest, inputGenerationOptions));

    // then
    expect(actualGeneration).toEqual(expectedGeneration);
    expect(tests.engineProcessingServiceMock.generate).toHaveBeenCalledWith(inputGenerationRequest, inputGenerationOptions);
    verifyNoOtherCalls(tests, [tests.engineProcessingServiceMock.generate]);
  });
});

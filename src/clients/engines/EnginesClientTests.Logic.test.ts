import { describe, expect, it } from "vitest";

import {
  createEnginesClientTests,
  createRandomEngineReady,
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
});

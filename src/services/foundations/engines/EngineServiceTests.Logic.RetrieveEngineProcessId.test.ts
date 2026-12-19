import { describe, expect, it } from "vitest";

import { createEngineServiceTests, createRandomNumber, startEngine, verifyNoOtherCalls } from "./EngineServiceTests.js";

describe("EngineService.retrieveEngineProcessId", () => {
  it("ShouldRetrieveEngineProcessId", async () => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const randomProcessId = createRandomNumber();
    const expectedProcessId = randomProcessId;
    tests.processBrokerMock.selectProcessId.mockReturnValue(randomProcessId);

    // when
    const actualProcessId = await tests.engineService.retrieveEngineProcessId();

    // then
    expect(actualProcessId).toBe(expectedProcessId);
    expect(tests.processBrokerMock.selectProcessId).toHaveBeenCalledTimes(1);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.selectProcessId]);
  });
});

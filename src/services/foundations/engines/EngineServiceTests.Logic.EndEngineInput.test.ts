import { describe, expect, it } from "vitest";

import { createEngineServiceTests, startEngine, verifyNoOtherCalls } from "./EngineServiceTests.js";

describe("EngineService.endEngineInput", () => {
  it("ShouldEndEngineInput", async () => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    tests.processBrokerMock.endProcessInput.mockResolvedValue();

    // when
    await tests.engineService.endEngineInput();

    // then
    expect(tests.processBrokerMock.endProcessInput).toHaveBeenCalledTimes(1);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.endProcessInput]);
  });
});

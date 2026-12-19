import { describe, expect, it } from "vitest";

import { createEngineServiceTests, createPendingPromise, createRandomNumber, startEngine, verifyNoOtherCalls } from "./EngineServiceTests.js";

describe("EngineService.waitForEngineExit", () => {
  it.each([
    [true, false],
    [false, true],
  ])("ShouldWaitForEngineExit", async (engineExits, waitEnds) => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const randomTimeoutMilliseconds = createRandomNumber();
    const expectedExited = engineExits;
    tests.processBrokerMock.waitForProcessExit.mockReturnValue(engineExits ? Promise.resolve(createRandomNumber(0, 255)) : createPendingPromise());
    tests.timeBrokerMock.delay.mockReturnValue(waitEnds ? Promise.resolve() : createPendingPromise());

    // when
    const actualExited = await tests.engineService.waitForEngineExit(randomTimeoutMilliseconds);

    // then
    expect(actualExited).toBe(expectedExited);
    expect(tests.processBrokerMock.waitForProcessExit).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.delay).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.delay).toHaveBeenCalledWith(randomTimeoutMilliseconds);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.waitForProcessExit, tests.timeBrokerMock.delay]);
  });
});

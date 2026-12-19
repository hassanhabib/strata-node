import { describe, expect, it } from "vitest";

import { EngineProcessingDependencyException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyException.js";
import { UnendedEngineProcessingException } from "../../../models/processings/engines/exceptions/UnendedEngineProcessingException.js";
import {
  createEngineProcessingServiceTests,
  expectSameExceptionAs,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.quitEngine exceptions", () => {
  it("ShouldThrowDependencyExceptionOnQuitIfEngineDoesNotEndAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const unendedEngineProcessingException = new UnendedEngineProcessingException("The engine did not end after it was killed.");

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      unendedEngineProcessingException,
    );

    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.signalEngine.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValue(false);

    // when
    const quitEngineTask = tests.engineProcessingService.quitEngine();

    // then
    const actualError = await quitEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["quit"]]);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.signalEngine.mock.calls).toEqual([["terminate"], ["kill"]]);
    expect(tests.engineServiceMock.waitForEngineExit.mock.calls).toEqual([[20_000], [5_000], [20_000]]);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.signalEngine,
      tests.engineServiceMock.waitForEngineExit,
      tests.loggingBrokerMock.logError,
    ]);
  });
});

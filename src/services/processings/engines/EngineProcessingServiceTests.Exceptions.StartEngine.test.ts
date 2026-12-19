import { describe, expect, it } from "vitest";

import { EngineProcessingDependencyException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyException.js";
import { NotReadyEngineProcessingException } from "../../../models/processings/engines/exceptions/NotReadyEngineProcessingException.js";
import {
  createEngineProcessingServiceTests,
  createRandomEngineStart,
  createRandomNumber,
  createRandomString,
  expectSameExceptionAs,
  setEngineEvents,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.startEngine exceptions", () => {
  it("ShouldThrowDependencyExceptionOnStartIfEngineEndsBeforeItIsReadyAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    const randomExitCode = createRandomNumber(1, 255);
    const randomMessage = createRandomString();

    const notReadyEngineProcessingException = new NotReadyEngineProcessingException(
      `The engine ended before it was ready (exit code ${randomExitCode}): cudaMalloc failed; ${randomMessage}.`,
    );

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      notReadyEngineProcessingException,
    );

    tests.engineServiceMock.startEngine.mockResolvedValue();

    setEngineEvents(tests, [
      { kind: "error", message: "cudaMalloc failed", fatal: false },
      { kind: "error", message: randomMessage, fatal: false },
      { kind: "ended", exitCode: randomExitCode },
    ]);

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(createRandomEngineStart());

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.startEngine).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(3);
    expect(tests.timeBrokerMock.retrieveCurrentMilliseconds).toHaveBeenCalledTimes(4);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.startEngine,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.timeBrokerMock.retrieveCurrentMilliseconds,
      tests.loggingBrokerMock.logError,
    ]);
  });
});

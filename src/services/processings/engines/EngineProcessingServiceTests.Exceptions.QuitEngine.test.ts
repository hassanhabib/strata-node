import { describe, expect, it } from "vitest";

import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidEngineTimeoutException } from "../../../models/foundations/engines/exceptions/InvalidEngineTimeoutException.js";
import { EngineProcessingDependencyException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyException.js";
import { EngineProcessingDependencyValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyValidationException.js";
import { EngineProcessingServiceException } from "../../../models/processings/engines/exceptions/EngineProcessingServiceException.js";
import { FailedEngineProcessingServiceException } from "../../../models/processings/engines/exceptions/FailedEngineProcessingServiceException.js";
import { UnendedEngineProcessingException } from "../../../models/processings/engines/exceptions/UnendedEngineProcessingException.js";
import {
  createEngineProcessingServiceTests,
  createRandomString,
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

  it("ShouldThrowDependencyValidationExceptionOnQuitIfEngineValidationErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const invalidEngineTimeoutException = new InvalidEngineTimeoutException(createRandomString());
    const engineValidationException = new EngineValidationException(createRandomString(), invalidEngineTimeoutException);

    const expectedEngineProcessingDependencyValidationException = new EngineProcessingDependencyValidationException(
      "Engine processing dependency validation error occurred, fix the errors and try again.",
      invalidEngineTimeoutException,
    );

    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockRejectedValue(engineValidationException);

    // when
    const quitEngineTask = tests.engineProcessingService.quitEngine();

    // then
    const actualError = await quitEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyValidationException);
    expect(tests.engineServiceMock.sendControl).toHaveBeenCalledTimes(2);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyValidationException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
      tests.loggingBrokerMock.logError,
    ]);
  });

  it("ShouldThrowDependencyExceptionOnQuitIfEngineDependencyErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const engineDependencyException = new EngineDependencyException(createRandomString(), new Error(createRandomString()));

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      engineDependencyException,
    );

    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockRejectedValue(engineDependencyException);

    // when
    const quitEngineTask = tests.engineProcessingService.quitEngine();

    // then
    const actualError = await quitEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.sendControl).toHaveBeenCalledTimes(2);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
      tests.loggingBrokerMock.logError,
    ]);
  });

  it("ShouldThrowServiceExceptionOnQuitIfServiceErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const serviceError = new Error(createRandomString());

    const failedEngineProcessingServiceException = new FailedEngineProcessingServiceException(
      "Failed engine processing service error occurred, contact support.",
      serviceError,
    );

    const expectedEngineProcessingServiceException = new EngineProcessingServiceException(
      "Engine processing service error occurred, contact support.",
      failedEngineProcessingServiceException,
    );

    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockRejectedValue(serviceError);

    // when
    const quitEngineTask = tests.engineProcessingService.quitEngine();

    // then
    const actualError = await quitEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingServiceException);
    expect(tests.engineServiceMock.sendControl).toHaveBeenCalledTimes(2);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingServiceException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
      tests.loggingBrokerMock.logError,
    ]);
  });
});

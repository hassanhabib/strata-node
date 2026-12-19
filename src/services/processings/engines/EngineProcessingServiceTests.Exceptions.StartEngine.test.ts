import { describe, expect, it } from "vitest";

import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineServiceException } from "../../../models/foundations/engines/exceptions/EngineServiceException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { EngineProcessingDependencyException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyException.js";
import { EngineProcessingDependencyValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyValidationException.js";
import { EngineProcessingServiceException } from "../../../models/processings/engines/exceptions/EngineProcessingServiceException.js";
import { FailedEngineProcessingServiceException } from "../../../models/processings/engines/exceptions/FailedEngineProcessingServiceException.js";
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

  it("ShouldThrowDependencyExceptionOnStartIfEngineIsSilentAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    const randomReadinessWindow = createRandomNumber(10_000, 60_000);
    const inputEngineStart = { ...createRandomEngineStart(), readinessWindowMilliseconds: randomReadinessWindow };

    const notReadyEngineProcessingException = new NotReadyEngineProcessingException(
      `The engine said nothing for ${Math.round(randomReadinessWindow / 1000)} s while it started; it was ended.`,
    );

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      notReadyEngineProcessingException,
    );

    tests.engineServiceMock.startEngine.mockResolvedValue();
    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValue(true);
    setEngineEvents(tests, [{ kind: "silent" }]);

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(inputEngineStart);

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.startEngine).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.retrieveEngineEvent.mock.calls).toEqual([[randomReadinessWindow]]);
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["quit"]]);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.retrieveCurrentMilliseconds).toHaveBeenCalledTimes(2);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.startEngine,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
      tests.timeBrokerMock.retrieveCurrentMilliseconds,
      tests.loggingBrokerMock.logError,
    ]);
  });

  it("ShouldThrowDependencyExceptionOnStartIfEngineIsNotReadyWithinCeilingAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    const randomReadinessCeiling = createRandomNumber(100_000, 1_000_000);

    const inputEngineStart = {
      ...createRandomEngineStart(),
      readinessWindowMilliseconds: 60_000,
      readinessCeilingMilliseconds: randomReadinessCeiling,
    };

    const notReadyEngineProcessingException = new NotReadyEngineProcessingException(
      `The engine was not ready within ${Math.round(randomReadinessCeiling / 1000)} s; it was ended.`,
    );

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      notReadyEngineProcessingException,
    );

    tests.engineServiceMock.startEngine.mockResolvedValue();
    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValue(true);

    tests.timeBrokerMock.retrieveCurrentMilliseconds
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(randomReadinessCeiling - 10)
      .mockReturnValueOnce(randomReadinessCeiling);

    setEngineEvents(tests, [{ kind: "silent" }]);

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(inputEngineStart);

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.startEngine).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.retrieveEngineEvent.mock.calls).toEqual([[10]]);
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["quit"]]);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.retrieveCurrentMilliseconds).toHaveBeenCalledTimes(3);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.startEngine,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
      tests.timeBrokerMock.retrieveCurrentMilliseconds,
      tests.loggingBrokerMock.logError,
    ]);
  });

  it("ShouldThrowDependencyValidationExceptionOnStartIfEngineValidationErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    const invalidEngineStartException = new InvalidEngineStartException(createRandomString());
    const engineValidationException = new EngineValidationException(createRandomString(), invalidEngineStartException);

    const expectedEngineProcessingDependencyValidationException = new EngineProcessingDependencyValidationException(
      "Engine processing dependency validation error occurred, fix the errors and try again.",
      invalidEngineStartException,
    );

    tests.engineServiceMock.startEngine.mockRejectedValue(engineValidationException);

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(createRandomEngineStart());

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyValidationException);
    expect(tests.engineServiceMock.startEngine).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyValidationException);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.startEngine, tests.loggingBrokerMock.logError]);
  });

  it.each([
    () => new EngineDependencyException(createRandomString(), new Error(createRandomString())),
    () => new EngineServiceException(createRandomString(), new Error(createRandomString())),
  ])("ShouldThrowDependencyExceptionOnStartIfEngineDependencyErrorOccursAndLogIt", async (createDependencyException) => {
    // given
    const tests = createEngineProcessingServiceTests();
    const dependencyException = createDependencyException();

    const expectedEngineProcessingDependencyException = new EngineProcessingDependencyException(
      "Engine processing dependency error occurred, contact support.",
      dependencyException,
    );

    tests.engineServiceMock.startEngine.mockRejectedValue(dependencyException);

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(createRandomEngineStart());

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingDependencyException);
    expect(tests.engineServiceMock.startEngine).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingDependencyException);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.startEngine, tests.loggingBrokerMock.logError]);
  });

  it("ShouldThrowServiceExceptionOnStartIfServiceErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    const serviceError = new Error(createRandomString());

    const failedEngineProcessingServiceException = new FailedEngineProcessingServiceException(
      "Failed engine processing service error occurred, contact support.",
      serviceError,
    );

    const expectedEngineProcessingServiceException = new EngineProcessingServiceException(
      "Engine processing service error occurred, contact support.",
      failedEngineProcessingServiceException,
    );

    tests.engineServiceMock.startEngine.mockRejectedValue(serviceError);

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(createRandomEngineStart());

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingServiceException);
    expect(tests.engineServiceMock.startEngine).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingServiceException);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.startEngine, tests.loggingBrokerMock.logError]);
  });
});

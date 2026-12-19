import { describe, expect, it } from "vitest";

import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineDependencyValidationException } from "../../../models/foundations/engines/exceptions/EngineDependencyValidationException.js";
import { EngineServiceException } from "../../../models/foundations/engines/exceptions/EngineServiceException.js";
import { FailedEngineDependencyException } from "../../../models/foundations/engines/exceptions/FailedEngineDependencyException.js";
import { FailedEngineServiceException } from "../../../models/foundations/engines/exceptions/FailedEngineServiceException.js";
import { InvalidArgumentEngineException } from "../../../models/foundations/engines/exceptions/InvalidArgumentEngineException.js";
import {
  createEngineServiceTests,
  createErrorWithCode,
  createRandomEngineStart,
  createRandomString,
  expectSameExceptionAs,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.startEngine exceptions", () => {
  it.each(["ENOENT", "EACCES", "EPERM", "ENOEXEC"])(
    "ShouldThrowCriticalDependencyExceptionOnStartIfCriticalErrorOccursAndLogIt",
    async (criticalErrorCode) => {
      // given
      const tests = createEngineServiceTests();
      const criticalError = createErrorWithCode(criticalErrorCode);

      const failedEngineDependencyException = new FailedEngineDependencyException(
        "Failed engine dependency error occurred, contact support.",
        criticalError,
      );

      const expectedEngineDependencyException = new EngineDependencyException(
        "Engine dependency error occurred, contact support.",
        failedEngineDependencyException,
      );

      tests.processBrokerMock.startProcess.mockRejectedValue(criticalError);

      // when
      const startEngineTask = tests.engineService.startEngine(createRandomEngineStart());

      // then
      const actualError = await startEngineTask.catch((error: unknown) => error);
      expectSameExceptionAs(actualError, expectedEngineDependencyException);
      expect(tests.processBrokerMock.startProcess).toHaveBeenCalledTimes(1);
      expect(tests.loggingBrokerMock.logCritical).toHaveBeenCalledTimes(1);
      expectSameExceptionAs(tests.loggingBrokerMock.logCritical.mock.calls[0]?.[0], expectedEngineDependencyException);
      verifyNoOtherCalls(tests, [tests.processBrokerMock.startProcess, tests.loggingBrokerMock.logCritical]);
    },
  );

  it.each(["ERR_INVALID_ARG_TYPE", "ERR_INVALID_ARG_VALUE"])(
    "ShouldThrowDependencyValidationExceptionOnStartIfArgumentErrorOccursAndLogIt",
    async (argumentErrorCode) => {
      // given
      const tests = createEngineServiceTests();
      const argumentError = createErrorWithCode(argumentErrorCode);

      const invalidArgumentEngineException = new InvalidArgumentEngineException(
        "Invalid engine argument error occurred, fix the errors and try again.",
        argumentError,
      );

      const expectedEngineDependencyValidationException = new EngineDependencyValidationException(
        "Engine dependency validation error occurred, fix the errors and try again.",
        invalidArgumentEngineException,
      );

      tests.processBrokerMock.startProcess.mockRejectedValue(argumentError);

      // when
      const startEngineTask = tests.engineService.startEngine(createRandomEngineStart());

      // then
      const actualError = await startEngineTask.catch((error: unknown) => error);
      expectSameExceptionAs(actualError, expectedEngineDependencyValidationException);
      expect(tests.processBrokerMock.startProcess).toHaveBeenCalledTimes(1);
      expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
      expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineDependencyValidationException);
      verifyNoOtherCalls(tests, [tests.processBrokerMock.startProcess, tests.loggingBrokerMock.logError]);
    },
  );

  it.each(["EAGAIN", "EMFILE", "ENOMEM"])(
    "ShouldThrowDependencyExceptionOnStartIfDependencyErrorOccursAndLogIt",
    async (dependencyErrorCode) => {
      // given
      const tests = createEngineServiceTests();
      const dependencyError = createErrorWithCode(dependencyErrorCode);

      const failedEngineDependencyException = new FailedEngineDependencyException(
        "Failed engine dependency error occurred, contact support.",
        dependencyError,
      );

      const expectedEngineDependencyException = new EngineDependencyException(
        "Engine dependency error occurred, contact support.",
        failedEngineDependencyException,
      );

      tests.processBrokerMock.startProcess.mockRejectedValue(dependencyError);

      // when
      const startEngineTask = tests.engineService.startEngine(createRandomEngineStart());

      // then
      const actualError = await startEngineTask.catch((error: unknown) => error);
      expectSameExceptionAs(actualError, expectedEngineDependencyException);
      expect(tests.processBrokerMock.startProcess).toHaveBeenCalledTimes(1);
      expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
      expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineDependencyException);
      verifyNoOtherCalls(tests, [tests.processBrokerMock.startProcess, tests.loggingBrokerMock.logError]);
    },
  );

  it("ShouldThrowServiceExceptionOnStartIfServiceErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineServiceTests();
    const serviceError = new Error(createRandomString());

    const failedEngineServiceException = new FailedEngineServiceException(
      "Failed engine service error occurred, contact support.",
      serviceError,
    );

    const expectedEngineServiceException = new EngineServiceException(
      "Engine service error occurred, contact support.",
      failedEngineServiceException,
    );

    tests.processBrokerMock.startProcess.mockRejectedValue(serviceError);

    // when
    const startEngineTask = tests.engineService.startEngine(createRandomEngineStart());

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineServiceException);
    expect(tests.processBrokerMock.startProcess).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineServiceException);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.startProcess, tests.loggingBrokerMock.logError]);
  });
});

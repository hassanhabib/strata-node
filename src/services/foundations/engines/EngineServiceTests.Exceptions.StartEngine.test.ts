import { describe, expect, it } from "vitest";

import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { FailedEngineDependencyException } from "../../../models/foundations/engines/exceptions/FailedEngineDependencyException.js";
import {
  createEngineServiceTests,
  createErrorWithCode,
  createRandomEngineStart,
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
});

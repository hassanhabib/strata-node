import { describe, expect, it } from "vitest";

import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { FailedEngineDependencyException } from "../../../models/foundations/engines/exceptions/FailedEngineDependencyException.js";
import {
  createEngineServiceTests,
  createErrorWithCode,
  createPendingPromise,
  createRandomNumber,
  expectSameExceptionAs,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.waitForEngineExit exceptions", () => {
  it.each(["EPIPE", "ERR_STREAM_DESTROYED", "ECONNRESET"])(
    "ShouldThrowDependencyExceptionOnWaitForEngineExitIfDependencyErrorOccursAndLogIt",
    async (dependencyErrorCode) => {
      // given
      const tests = createEngineServiceTests();
      await startEngine(tests);
      const dependencyError = createErrorWithCode(dependencyErrorCode);

      const failedEngineDependencyException = new FailedEngineDependencyException(
        "Failed engine dependency error occurred, contact support.",
        dependencyError,
      );

      const expectedEngineDependencyException = new EngineDependencyException(
        "Engine dependency error occurred, contact support.",
        failedEngineDependencyException,
      );

      tests.processBrokerMock.waitForProcessExit.mockRejectedValue(dependencyError);
      tests.timeBrokerMock.delay.mockReturnValue(createPendingPromise());

      // when
      const task = tests.engineService.waitForEngineExit(createRandomNumber());

      // then
      const actualError = await task.catch((error: unknown) => error);
      expectSameExceptionAs(actualError, expectedEngineDependencyException);
      expect(tests.processBrokerMock.waitForProcessExit).toHaveBeenCalledTimes(1);
      expect(tests.timeBrokerMock.delay).toHaveBeenCalledTimes(1);
      expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
      expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineDependencyException);
      verifyNoOtherCalls(tests, [tests.processBrokerMock.waitForProcessExit, tests.timeBrokerMock.delay, tests.loggingBrokerMock.logError]);
    },
  );
});

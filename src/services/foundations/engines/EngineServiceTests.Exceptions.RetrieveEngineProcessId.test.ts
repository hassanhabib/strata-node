import { describe, expect, it } from "vitest";

import { EngineServiceException } from "../../../models/foundations/engines/exceptions/EngineServiceException.js";
import { FailedEngineServiceException } from "../../../models/foundations/engines/exceptions/FailedEngineServiceException.js";
import {
  createEngineServiceTests,
  createRandomString,
  expectSameExceptionAs,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.retrieveEngineProcessId exceptions", () => {
  it("ShouldThrowServiceExceptionOnRetrieveEngineProcessIdIfServiceErrorOccursAndLogIt", async () => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const serviceError = new Error(createRandomString());

    const failedEngineServiceException = new FailedEngineServiceException(
      "Failed engine service error occurred, contact support.",
      serviceError,
    );

    const expectedEngineServiceException = new EngineServiceException(
      "Engine service error occurred, contact support.",
      failedEngineServiceException,
    );

    tests.processBrokerMock.selectProcessId.mockImplementation(() => {
      throw serviceError;
    });

    // when
    const task = tests.engineService.retrieveEngineProcessId();

    // then
    const actualError = await task.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineServiceException);
    expect(tests.processBrokerMock.selectProcessId).toHaveBeenCalledTimes(1);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineServiceException);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.selectProcessId, tests.loggingBrokerMock.logError]);
  });
});

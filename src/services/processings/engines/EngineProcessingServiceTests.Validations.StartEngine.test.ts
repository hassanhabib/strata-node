import { describe, expect, it } from "vitest";

import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import { EngineProcessingValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import { NullEngineStartProcessingException } from "../../../models/processings/engines/exceptions/NullEngineStartProcessingException.js";
import {
  createEngineProcessingServiceTests,
  expectSameExceptionAs,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.startEngine validations", () => {
  it("ShouldThrowValidationExceptionOnStartIfEngineStartIsNullAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    const nullEngineStart = null as unknown as EngineStart;
    const nullEngineStartProcessingException = new NullEngineStartProcessingException("Engine start is null.");

    const expectedEngineProcessingValidationException = new EngineProcessingValidationException(
      "Engine processing validation error occurred, fix the errors and try again.",
      nullEngineStartProcessingException,
    );

    // when
    const startEngineTask = tests.engineProcessingService.startEngine(nullEngineStart);

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});

import { describe, expect, it } from "vitest";

import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { NullEngineStartException } from "../../../models/foundations/engines/exceptions/NullEngineStartException.js";
import { createEngineServiceTests, expectSameExceptionAs, verifyNoOtherCalls } from "./EngineServiceTests.js";

describe("EngineService.startEngine validations", () => {
  it("ShouldThrowValidationExceptionOnStartIfEngineStartIsNullAndLogIt", async () => {
    // given
    const tests = createEngineServiceTests();
    const nullEngineStart = null as unknown as EngineStart;
    const nullEngineStartException = new NullEngineStartException("Engine start is null.");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      nullEngineStartException,
    );

    // when
    const startEngineTask = tests.engineService.startEngine(nullEngineStart);

    // then
    const actualError = await startEngineTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});

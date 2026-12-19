import { describe, expect, it } from "vitest";

import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { NullGenerationRequestException } from "../../../models/foundations/engines/exceptions/NullGenerationRequestException.js";
import {
  createEngineServiceTests,
  expectSameExceptionAs,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

describe("EngineService.sendGeneration validations", () => {
  it("ShouldThrowValidationExceptionOnSendGenerationIfGenerationRequestIsNullAndLogIt", async () => {
    // given
    const tests = createEngineServiceTests();
    const nullGenerationRequest = null as unknown as GenerationRequest;
    const nullGenerationRequestException = new NullGenerationRequestException("Generation request is null.");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      nullGenerationRequestException,
    );

    // when
    const sendGenerationTask = tests.engineService.sendGeneration(nullGenerationRequest);

    // then
    const actualError = await sendGenerationTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});

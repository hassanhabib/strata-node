import { describe, expect, it } from "vitest";

import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { EngineProcessingValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import { NullGenerationRequestProcessingException } from "../../../models/processings/engines/exceptions/NullGenerationRequestProcessingException.js";
import {
  createEngineProcessingServiceTests,
  expectSameExceptionAs,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.generate validations", () => {
  it("ShouldThrowValidationExceptionOnGenerateIfGenerationRequestIsNullAndLogIt", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const nullGenerationRequest = null as unknown as GenerationRequest;
    const nullGenerationRequestProcessingException = new NullGenerationRequestProcessingException("Generation request is null.");

    const expectedEngineProcessingValidationException = new EngineProcessingValidationException(
      "Engine processing validation error occurred, fix the errors and try again.",
      nullGenerationRequestProcessingException,
    );

    // when
    const generateTask = tests.engineProcessingService.generate(nullGenerationRequest).next();

    // then
    const actualError = await generateTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineProcessingValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineProcessingValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});

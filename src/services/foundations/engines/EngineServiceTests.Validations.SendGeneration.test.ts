import { describe, expect, it } from "vitest";

import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidGenerationRequestException } from "../../../models/foundations/engines/exceptions/InvalidGenerationRequestException.js";
import { NotStartedEngineException } from "../../../models/foundations/engines/exceptions/NotStartedEngineException.js";
import { NullGenerationRequestException } from "../../../models/foundations/engines/exceptions/NullGenerationRequestException.js";
import {
  createEngineServiceTests,
  createRandomGenerationRequest,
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

  it.each([[[]], [[-1, 1.5]]])("ShouldThrowValidationExceptionOnSendGenerationIfGenerationRequestIsInvalidAndLogIt", async (invalidTokenIds) => {
    // given
    const tests = createEngineServiceTests();

    const invalidGenerationRequest: GenerationRequest = {
      tokenIds: invalidTokenIds,
      maxNewTokens: 0,
      sampling: {
        temperature: -1,
        topP: 0,
        topK: -1,
        minP: 2,
        repetitionPenalty: 0,
        frequencyPenalty: Number.NaN,
        presencePenalty: Number.NaN,
        penaltyLastN: 0,
        seed: -1,
      },
    };

    const invalidGenerationRequestException = new InvalidGenerationRequestException(
      "Invalid generation request. Please correct the errors and try again.",
    );

    invalidGenerationRequestException.upsertDataList("TokenIds", "At least one token id is required, each a whole number of 0 or more");
    invalidGenerationRequestException.upsertDataList("MaxNewTokens", "Value must be a whole number of 1 or more");
    invalidGenerationRequestException.upsertDataList("Temperature", "Value is out of range");
    invalidGenerationRequestException.upsertDataList("TopP", "Value is out of range");
    invalidGenerationRequestException.upsertDataList("TopK", "Value must be a whole number of 0 or more");
    invalidGenerationRequestException.upsertDataList("MinP", "Value is out of range");
    invalidGenerationRequestException.upsertDataList("RepetitionPenalty", "Value is out of range");
    invalidGenerationRequestException.upsertDataList("FrequencyPenalty", "Value is out of range");
    invalidGenerationRequestException.upsertDataList("PresencePenalty", "Value is out of range");
    invalidGenerationRequestException.upsertDataList("PenaltyLastN", "Value must be a whole number of 1 or more");
    invalidGenerationRequestException.upsertDataList("Seed", "Value must be a whole number of 0 or more");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      invalidGenerationRequestException,
    );

    // when
    const sendGenerationTask = tests.engineService.sendGeneration(invalidGenerationRequest);

    // then
    const actualError = await sendGenerationTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });

  it("ShouldThrowValidationExceptionOnSendGenerationIfEngineIsNotStartedAndLogIt", async () => {
    // given
    const tests = createEngineServiceTests();
    const notStartedEngineException = new NotStartedEngineException("Engine is not started. Start it and try again.");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      notStartedEngineException,
    );

    // when
    const sendGenerationTask = tests.engineService.sendGeneration(createRandomGenerationRequest());

    // then
    const actualError = await sendGenerationTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedEngineValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});

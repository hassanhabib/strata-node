import { describe, expect, it } from "vitest";

import { EngineAlreadyStartedException } from "../../../models/foundations/engines/exceptions/EngineAlreadyStartedException.js";
import { EngineNotStartedException } from "../../../models/foundations/engines/exceptions/EngineNotStartedException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { InvalidGenerationRequestException } from "../../../models/foundations/engines/exceptions/InvalidGenerationRequestException.js";
import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { caught, createEngineServiceTests, createRandomString, expectSameExceptionAs, line } from "./EngineServiceTests.js";

describe("EngineService validations", () => {
  it("ShouldThrowValidationExceptionOnStartIfEngineStartIsInvalidAndLogItAsync", async () => {
    // given
    const { engineService, processBrokerMock, loggingBrokerMock } = createEngineServiceTests();

    const invalidEngineStart = {
      executablePath: " ",
      arguments: ["--serve", 3],
      readinessWindowMilliseconds: 0,
      readinessCeilingMilliseconds: -1,
    } as unknown as EngineStart;

    const invalidEngineStartException = new InvalidEngineStartException(
      "Invalid engine start. Please correct the errors and try again.",
    );

    invalidEngineStartException.upsertDataList("ExecutablePath", "Text is required");
    invalidEngineStartException.upsertDataList("Arguments", "Every argument must be text");
    invalidEngineStartException.upsertDataList("Arguments", "--serve is added by the engine service");
    invalidEngineStartException.upsertDataList("ReadinessWindowMilliseconds", "Value must be greater than 0");
    invalidEngineStartException.upsertDataList("ReadinessCeilingMilliseconds", "Value must be greater than 0");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      invalidEngineStartException,
    );

    // when
    const actualException = await caught(engineService.startEngine(invalidEngineStart));

    // then
    expectSameExceptionAs(actualException, expectedEngineValidationException);
    expectSameExceptionAs(loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    expect(processBrokerMock.startProcess).not.toHaveBeenCalled();
  });

  it("ShouldThrowValidationExceptionOnStartIfEngineIsAlreadyStartedAsync", async () => {
    // given
    const { engineService, processBrokerMock } = createEngineServiceTests();
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      new EngineAlreadyStartedException("Engine is already started. Quit it before starting another."),
    );

    // when
    const actualException = await caught(engineService.startEngine({ executablePath: createRandomString(), arguments: [] }));

    // then
    expectSameExceptionAs(actualException, expectedEngineValidationException);
    expect(processBrokerMock.startProcess).toHaveBeenCalledTimes(1);
  });

  it("ShouldThrowValidationExceptionOnSendGenerationIfRequestIsInvalidAndLogItAsync", async () => {
    // given
    const { engineService, processHandleMock, loggingBrokerMock } = createEngineServiceTests([line("READY 8")]);
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });

    const invalidRequest = {
      tokenIds: [1, -2, 3.5, 4, 5, 6, 7, 8],
      maxNewTokens: 0,
      sampling: { temperature: -1, topP: 0, topK: 1.5, minP: 2, penaltyLastN: 0, seed: -3 },
    } as GenerationRequest;

    const invalidGenerationRequestException = new InvalidGenerationRequestException(
      "Invalid generation request. Please correct the errors and try again.",
    );

    invalidGenerationRequestException.upsertDataList("TokenIds", "Every token id must be a whole number of 0 or more");
    invalidGenerationRequestException.upsertDataList("TokenIds", "The prompt leaves no room in the engine's context of 8 tokens");
    invalidGenerationRequestException.upsertDataList("MaxNewTokens", "Value must be a whole number of 1 or more");
    invalidGenerationRequestException.upsertDataList("Temperature", "Value must be 0 or more");
    invalidGenerationRequestException.upsertDataList("TopP", "Value must be above 0 and at most 1");
    invalidGenerationRequestException.upsertDataList("TopK", "Value must be a whole number of 0 or more");
    invalidGenerationRequestException.upsertDataList("MinP", "Value must be between 0 and 1");
    invalidGenerationRequestException.upsertDataList("PenaltyLastN", "Value must be a whole number of 1 or more");
    invalidGenerationRequestException.upsertDataList("Seed", "Value must be a whole number of 0 or more");

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      invalidGenerationRequestException,
    );

    // when
    const actualException = await caught(engineService.sendGeneration(invalidRequest));

    // then
    expectSameExceptionAs(actualException, expectedEngineValidationException);
    expectSameExceptionAs(loggingBrokerMock.logError.mock.calls[0]?.[0], expectedEngineValidationException);
    expect(processHandleMock.writeLine).not.toHaveBeenCalled();
  });

  it.each([
    ["sendGeneration", (service: ReturnType<typeof createEngineServiceTests>["engineService"]) => service.sendGeneration({ tokenIds: [1], maxNewTokens: 1 })],
    ["sendStop", (service: ReturnType<typeof createEngineServiceTests>["engineService"]) => service.sendStop()],
    ["readEvent", (service: ReturnType<typeof createEngineServiceTests>["engineService"]) => service.readEvent(1)],
  ])("ShouldThrowValidationExceptionOn %s IfEngineIsNotStartedAsync", async (_name, act) => {
    // given
    const { engineService } = createEngineServiceTests();

    const expectedEngineValidationException = new EngineValidationException(
      "Engine validation error occurred, fix the errors and try again.",
      new EngineNotStartedException("Engine is not started. Start it and try again."),
    );

    // when
    const actualException = await caught(act(engineService));

    // then
    expectSameExceptionAs(actualException, expectedEngineValidationException);
  });
});

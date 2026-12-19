import { describe, expect, it, vi } from "vitest";

import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import type { EngineEvent } from "../../../models/foundations/engines/EngineEvent.js";
import type { GenerationOutcome } from "../../../models/foundations/engines/GenerationOutcome.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidGenerationRequestException } from "../../../models/foundations/engines/exceptions/InvalidGenerationRequestException.js";
import { EngineEndedException } from "../../../models/orchestrations/generations/exceptions/EngineEndedException.js";
import { EngineFatalException } from "../../../models/orchestrations/generations/exceptions/EngineFatalException.js";
import { EngineSilentException } from "../../../models/orchestrations/generations/exceptions/EngineSilentException.js";
import { GenerationOrchestrationDependencyException } from "../../../models/orchestrations/generations/exceptions/GenerationOrchestrationDependencyException.js";
import { GenerationOrchestrationDependencyValidationException } from "../../../models/orchestrations/generations/exceptions/GenerationOrchestrationDependencyValidationException.js";
import { GenerationRefusedException } from "../../../models/orchestrations/generations/exceptions/GenerationRefusedException.js";
import type { EngineService } from "../../foundations/engines/EngineService.js";
import { caught, createLoggingBrokerMock, expectSameExceptionAs } from "../../foundations/engines/EngineServiceTests.js";
import { GenerationOrchestrationService } from "./GenerationOrchestrationService.js";

const OUTCOME: GenerationOutcome = {
  generatedTokens: 3,
  promptTokens: 4,
  promptMilliseconds: 10,
  decodeMilliseconds: 20,
  finishReason: "stop",
  fields: {},
};

function createGenerationTests(events: EngineEvent[]) {
  const queue = [...events];

  const engineServiceMock = {
    startEngine: vi.fn(),
    sendGeneration: vi.fn(async () => {}),
    sendStop: vi.fn(async () => {}),
    readEvent: vi.fn(async (): Promise<EngineEvent> => queue.shift() ?? { kind: "silent" }),
    quitEngine: vi.fn(async () => {}),
    isRunning: vi.fn(() => true),
  };

  const timeBrokerMock = { nowMilliseconds: vi.fn(() => 0) };
  const loggingBrokerMock = createLoggingBrokerMock();

  const generationService = new GenerationOrchestrationService(
    engineServiceMock as unknown as EngineService,
    timeBrokerMock as unknown as TimeBroker,
    loggingBrokerMock as unknown as LoggingBroker,
  );

  return { engineServiceMock, timeBrokerMock, loggingBrokerMock, generationService };
}

async function drive(generator: AsyncGenerator<number, GenerationOutcome>): Promise<{ tokens: number[]; outcome: GenerationOutcome }> {
  const tokens: number[] = [];

  for (;;) {
    const step = await generator.next();

    if (step.done === true) {
      return { tokens, outcome: step.value };
    }

    tokens.push(step.value);
  }
}

describe("GenerationOrchestrationService", () => {
  it("ShouldYieldTokensAndReturnOutcomeAsync", async () => {
    // given
    const onProgress = vi.fn();
    const { generationService, engineServiceMock } = createGenerationTests([
      { kind: "progress", readTokens: 2, totalTokens: 4 },
      { kind: "silent" },
      { kind: "token", tokenId: 10 },
      { kind: "information", values: { kv: "q8_0" } },
      { kind: "token", tokenId: 11 },
      { kind: "other", text: "BSTAT 1" },
      { kind: "token", tokenId: 12 },
      { kind: "done", outcome: OUTCOME },
    ]);

    // when
    const result = await drive(generationService.generate({ tokenIds: [1, 2, 3, 4], maxNewTokens: 3 }, { onProgress }));

    // then
    expect(result).toEqual({ tokens: [10, 11, 12], outcome: OUTCOME });
    expect(engineServiceMock.sendGeneration).toHaveBeenCalledWith({ tokenIds: [1, 2, 3, 4], maxNewTokens: 3 });
    expect(onProgress).toHaveBeenCalledWith(2, 4);
    expect(engineServiceMock.sendStop).not.toHaveBeenCalled();
  });

  it("ShouldStopEngineWhenSignalIsAbortedAsync", async () => {
    // given
    const controller = new AbortController();
    const { generationService, engineServiceMock } = createGenerationTests([
      { kind: "token", tokenId: 10 },
      { kind: "token", tokenId: 11 },
      { kind: "done", outcome: { ...OUTCOME, finishReason: "cancel" } },
    ]);

    const generator = generationService.generate({ tokenIds: [1], maxNewTokens: 8 }, { signal: controller.signal });

    // when
    const first = await generator.next();
    controller.abort();
    const rest = await drive(generator);

    // then
    expect(first).toEqual({ done: false, value: 10 });
    expect(rest.tokens).toEqual([]);
    expect(rest.outcome.finishReason).toBe("cancel");
    expect(engineServiceMock.sendStop).toHaveBeenCalledTimes(1);
  });

  it("ShouldStopAndDrainWhenCallerWalksAwayAsync", async () => {
    // given
    const { generationService, engineServiceMock } = createGenerationTests([
      { kind: "token", tokenId: 10 },
      { kind: "token", tokenId: 11 },
      { kind: "token", tokenId: 12 },
      { kind: "done", outcome: OUTCOME },
      { kind: "token", tokenId: 99 },
    ]);

    const generator = generationService.generate({ tokenIds: [1], maxNewTokens: 8 });

    // when
    await generator.next();
    await generator.return(OUTCOME);

    // then
    expect(engineServiceMock.sendStop).toHaveBeenCalledTimes(1);
    expect(engineServiceMock.readEvent).toHaveBeenCalledTimes(4);
  });

  it("ShouldRunRequestsOneAtATimeAsync", async () => {
    // given
    const { generationService, engineServiceMock } = createGenerationTests([
      { kind: "token", tokenId: 1 },
      { kind: "done", outcome: OUTCOME },
      { kind: "token", tokenId: 2 },
      { kind: "done", outcome: OUTCOME },
    ]);

    // when
    const [first, second] = await Promise.all([
      drive(generationService.generate({ tokenIds: [1], maxNewTokens: 1 })),
      drive(generationService.generate({ tokenIds: [2], maxNewTokens: 1 })),
    ]);

    // then
    expect(first.tokens).toEqual([1]);
    expect(second.tokens).toEqual([2]);
    expect(engineServiceMock.sendGeneration).toHaveBeenCalledTimes(2);
  });

  it("ShouldThrowDependencyValidationExceptionWhenEngineRefusesAsync", async () => {
    // given
    const { generationService, engineServiceMock } = createGenerationTests([{ kind: "error", message: "GEN: unknown key foo", fatal: false }]);

    const expected = new GenerationOrchestrationDependencyValidationException(
      "Generation dependency validation error occurred, fix the errors and try again.",
      new GenerationRefusedException("The engine refused the request: GEN: unknown key foo"),
    );

    // when
    const actualException = await caught(drive(generationService.generate({ tokenIds: [1], maxNewTokens: 1 })));

    // then
    expectSameExceptionAs(actualException, expected);
    expect(engineServiceMock.quitEngine).not.toHaveBeenCalled();
  });

  it("ShouldUnwrapFoundationValidationAsDependencyValidationAsync", async () => {
    // given
    const { generationService, engineServiceMock } = createGenerationTests([]);
    const invalid = new InvalidGenerationRequestException("Invalid generation request. Please correct the errors and try again.");
    invalid.upsertDataList("MaxNewTokens", "Value must be a whole number of 1 or more");
    engineServiceMock.sendGeneration.mockRejectedValueOnce(
      new EngineValidationException("Engine validation error occurred, fix the errors and try again.", invalid),
    );

    const expected = new GenerationOrchestrationDependencyValidationException(
      "Generation dependency validation error occurred, fix the errors and try again.",
      invalid,
    );

    // when
    const actualException = await caught(drive(generationService.generate({ tokenIds: [1], maxNewTokens: 0 })));

    // then
    expectSameExceptionAs(actualException, expected);
  });

  it("ShouldQuitEngineAndThrowDependencyExceptionOnFatalErrorAsync", async () => {
    // given
    const { generationService, engineServiceMock, loggingBrokerMock } = createGenerationTests([
      { kind: "token", tokenId: 1 },
      { kind: "error", message: "verify: timed out at layer 12", fatal: true },
    ]);

    const expected = new GenerationOrchestrationDependencyException(
      "Generation dependency error occurred, contact support.",
      new EngineFatalException("The engine failed and was ended: verify: timed out at layer 12"),
    );

    // when
    const actualException = await caught(drive(generationService.generate({ tokenIds: [1], maxNewTokens: 4 })));

    // then
    expectSameExceptionAs(actualException, expected);
    expect(engineServiceMock.quitEngine).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(loggingBrokerMock.logCritical.mock.calls[0]?.[0], expected);
  });

  it("ShouldThrowDependencyExceptionWhenEngineEndsMidRequestAsync", async () => {
    // given
    const { generationService } = createGenerationTests([{ kind: "token", tokenId: 1 }, { kind: "ended", exitCode: 139 }]);

    const expected = new GenerationOrchestrationDependencyException(
      "Generation dependency error occurred, contact support.",
      new EngineEndedException("The engine ended while a request ran (exit code 139)."),
    );

    // when
    const actualException = await caught(drive(generationService.generate({ tokenIds: [1], maxNewTokens: 4 })));

    // then
    expectSameExceptionAs(actualException, expected);
  });

  it("ShouldQuitSilentEngineAfterSilenceLimitAsync", async () => {
    // given
    const { generationService, engineServiceMock, timeBrokerMock } = createGenerationTests([]);
    let now = 0;
    timeBrokerMock.nowMilliseconds.mockImplementation(() => (now += 1_000));

    const expected = new GenerationOrchestrationDependencyException(
      "Generation dependency error occurred, contact support.",
      new EngineSilentException("The engine said nothing for 5 s while a request ran; it was ended."),
    );

    // when
    const actualException = await caught(
      drive(generationService.generate({ tokenIds: [1], maxNewTokens: 4 }, { silenceLimitMilliseconds: 5_000 })),
    );

    // then
    expectSameExceptionAs(actualException, expected);
    expect(engineServiceMock.quitEngine).toHaveBeenCalledTimes(1);
  });
});

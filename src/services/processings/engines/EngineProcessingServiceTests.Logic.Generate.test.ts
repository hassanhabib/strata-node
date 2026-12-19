import { setImmediate } from "node:timers/promises";

import { describe, expect, it, vi } from "vitest";

import {
  createEngineProcessingServiceTests,
  createRandomGenerationOutcome,
  createRandomGenerationRequest,
  createRandomNumber,
  readGeneration,
  setEngineEvents,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

describe("EngineProcessingService.generate", () => {
  it("ShouldGenerate", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const randomGenerationRequest = createRandomGenerationRequest();
    const inputGenerationRequest = structuredClone(randomGenerationRequest);
    const randomOutcome = createRandomGenerationOutcome();
    const randomTokenIds = [createRandomNumber(), createRandomNumber()];
    const expectedGeneration = { tokenIds: randomTokenIds, outcome: randomOutcome };
    const onProgress = vi.fn<(readTokens: number, totalTokens: number) => void>();
    tests.engineServiceMock.sendGeneration.mockResolvedValue();

    setEngineEvents(tests, [
      { kind: "progress", readTokens: 4, totalTokens: 8 },
      { kind: "resume", reusedTokens: 2 },
      { kind: "token", tokenId: randomTokenIds[0] as number },
      { kind: "other", text: "strata: offloaded" },
      { kind: "token", tokenId: randomTokenIds[1] as number },
      { kind: "done", outcome: randomOutcome },
    ]);

    // when
    const actualGeneration = await readGeneration(tests.engineProcessingService.generate(inputGenerationRequest, { onProgress }));

    // then
    expect(actualGeneration).toEqual(expectedGeneration);
    expect(onProgress.mock.calls).toEqual([[4, 8]]);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledWith(inputGenerationRequest);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(6);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledWith(500);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.sendGeneration, tests.engineServiceMock.retrieveEngineEvent]);
  });

  it("ShouldStopGenerationIfSignalIsAborted", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const abortController = new AbortController();
    const randomOutcome = createRandomGenerationOutcome();
    const randomTokenId = createRandomNumber();
    tests.engineServiceMock.sendGeneration.mockResolvedValue();
    tests.engineServiceMock.sendControl.mockResolvedValue();

    setEngineEvents(tests, [
      { kind: "token", tokenId: randomTokenId },
      { kind: "token", tokenId: createRandomNumber() },
      { kind: "done", outcome: randomOutcome },
    ]);

    // when
    const generation = tests.engineProcessingService.generate(createRandomGenerationRequest(), { signal: abortController.signal });
    const firstNext = await generation.next();
    abortController.abort();
    const secondNext = await generation.next();

    // then
    expect([firstNext, secondNext]).toEqual([
      { done: false, value: randomTokenId },
      { done: true, value: randomOutcome },
    ]);

    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"]]);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(3);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendGeneration,
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.retrieveEngineEvent,
    ]);
  });

  it("ShouldStopAndReadEngineToTheEndIfCallerStopsReading", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    tests.engineServiceMock.sendGeneration.mockResolvedValue();
    tests.engineServiceMock.sendControl.mockResolvedValue();

    setEngineEvents(tests, [
      { kind: "token", tokenId: createRandomNumber() },
      { kind: "token", tokenId: createRandomNumber() },
      { kind: "token", tokenId: createRandomNumber() },
      { kind: "done", outcome: createRandomGenerationOutcome() },
    ]);

    // when
    const generation = tests.engineProcessingService.generate(createRandomGenerationRequest());
    await generation.next();
    await generation.return(undefined as never);

    // then
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"]]);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(4);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendGeneration,
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.retrieveEngineEvent,
    ]);
  });

  it("ShouldEndEngineIfItIsSilentWhileReadToTheEnd", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    tests.engineServiceMock.sendGeneration.mockResolvedValue();
    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValue(true);

    setEngineEvents(tests, [
      { kind: "token", tokenId: createRandomNumber() },
      { kind: "silent" },
      { kind: "silent" },
      { kind: "done", outcome: createRandomGenerationOutcome() },
    ]);

    // when
    const generation = tests.engineProcessingService.generate(createRandomGenerationRequest(), { silenceLimitMilliseconds: 1_000 });
    await generation.next();
    await generation.return(undefined as never);

    // then
    expect(tests.engineServiceMock.sendGeneration).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["stop"], ["quit"]]);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(3);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit).toHaveBeenCalledTimes(1);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendGeneration,
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.retrieveEngineEvent,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
    ]);
  });

  it("ShouldGenerateOneRequestAtATime", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const firstGenerationRequest = createRandomGenerationRequest();
    const secondGenerationRequest = createRandomGenerationRequest();
    tests.engineServiceMock.sendGeneration.mockResolvedValue();

    setEngineEvents(tests, [
      { kind: "token", tokenId: createRandomNumber() },
      { kind: "done", outcome: createRandomGenerationOutcome() },
      { kind: "done", outcome: createRandomGenerationOutcome() },
    ]);

    // when
    const firstGeneration = tests.engineProcessingService.generate(firstGenerationRequest);
    const secondGeneration = tests.engineProcessingService.generate(secondGenerationRequest);
    await firstGeneration.next();
    const secondNext = secondGeneration.next();
    await setImmediate();
    const sentWhileFirstRuns = tests.engineServiceMock.sendGeneration.mock.calls.length;
    await readGeneration(firstGeneration);
    await secondNext;

    // then
    expect(sentWhileFirstRuns).toBe(1);
    expect(tests.engineServiceMock.sendGeneration.mock.calls).toEqual([[firstGenerationRequest], [secondGenerationRequest]]);
    expect(tests.engineServiceMock.retrieveEngineEvent).toHaveBeenCalledTimes(3);
    verifyNoOtherCalls(tests, [tests.engineServiceMock.sendGeneration, tests.engineServiceMock.retrieveEngineEvent]);
  });
});

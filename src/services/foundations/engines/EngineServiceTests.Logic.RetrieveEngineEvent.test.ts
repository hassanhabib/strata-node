import { describe, expect, it } from "vitest";

import type { EngineEvent } from "../../../models/foundations/engines/EngineEvent.js";
import {
  createEngineServiceTests,
  createPendingPromise,
  createRandomNumber,
  createRandomString,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineServiceTests.js";

function createEventCases(): ReadonlyArray<readonly [string, EngineEvent]> {
  const tokenId = createRandomNumber(0, 150_000);
  const maxContext = createRandomNumber(1024, 262_144);

  return [
    [`T ${tokenId}`, { kind: "token", tokenId }],
    [`T ${tokenId}\r`, { kind: "token", tokenId }],
    ["PP 512 2048 31.5 16000", { kind: "progress", readTokens: 512, totalTokens: 2048 }],
    ["RESUME 96", { kind: "resume", reusedTokens: 96 }],
    ["INFO engine=strata kv=q8_0", { kind: "information", values: { engine: "strata", kv: "q8_0" } }],
    [`READY ${maxContext} stop hold holdb`, { kind: "ready", maxContext, capabilities: ["stop", "hold", "holdb"] }],
    [`READY ${maxContext}`, { kind: "ready", maxContext, capabilities: [] }],
    [
      "DONE 12 40 85.5 410.25 stop 3 5 8 1 2 3 4 5 6 7 8 spec=on",
      {
        kind: "done",
        outcome: {
          generatedTokens: 12,
          promptTokens: 40,
          promptMilliseconds: 85.5,
          decodeMilliseconds: 410.25,
          finishReason: "stop",
          draftsAccepted: 3,
          draftsOffered: 5,
          reusedTokens: 8,
          fields: { spec: "on" },
        },
      },
    ],
    [
      "DONE 7 9 1.0 2.0 length",
      {
        kind: "done",
        outcome: { generatedTokens: 7, promptTokens: 9, promptMilliseconds: 1, decodeMilliseconds: 2, finishReason: "length", fields: {} },
      },
    ],
    ["ERR GEN: prompt is longer than the context", { kind: "error", message: "GEN: prompt is longer than the context", fatal: false }],
    ["ERR verify: timed out at layer 12", { kind: "error", message: "verify: timed out at layer 12", fatal: true }],
    ["ERR verify batch: an earlier window never finished", { kind: "error", message: "verify batch: an earlier window never finished", fatal: true }],
    ["ERR verify: the GPU stopped waiting", { kind: "error", message: "verify: the GPU stopped waiting", fatal: true }],
    ["strata serve: loading experts", { kind: "other", text: "strata serve: loading experts" }],
    ["T next", { kind: "other", text: "T next" }],
    ["DONE 1 2", { kind: "other", text: "DONE 1 2" }],
  ];
}

describe("EngineService.retrieveEngineEvent", () => {
  it.each(createEventCases())("ShouldRetrieveEngineEvent", async (engineLine, expectedEngineEvent) => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const randomTimeoutMilliseconds = createRandomNumber();
    tests.processBrokerMock.readProcessLine.mockResolvedValue({ done: false, value: engineLine });
    tests.timeBrokerMock.delay.mockReturnValue(createPendingPromise());

    // when
    const actualEngineEvent = await tests.engineService.retrieveEngineEvent(randomTimeoutMilliseconds);

    // then
    expect(actualEngineEvent).toEqual(expectedEngineEvent);
    expect(tests.processBrokerMock.readProcessLine).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.delay).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.delay).toHaveBeenCalledWith(randomTimeoutMilliseconds);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.readProcessLine, tests.timeBrokerMock.delay]);
  });

  it("ShouldRetrieveSilentEventIfNoLineArrivesInTime", async () => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const randomTimeoutMilliseconds = createRandomNumber();
    const expectedEngineEvent: EngineEvent = { kind: "silent" };
    tests.processBrokerMock.readProcessLine.mockReturnValue(createPendingPromise());
    tests.timeBrokerMock.delay.mockResolvedValue();

    // when
    const actualEngineEvent = await tests.engineService.retrieveEngineEvent(randomTimeoutMilliseconds);

    // then
    expect(actualEngineEvent).toEqual(expectedEngineEvent);
    expect(tests.processBrokerMock.readProcessLine).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.delay).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.delay).toHaveBeenCalledWith(randomTimeoutMilliseconds);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.readProcessLine, tests.timeBrokerMock.delay]);
  });

  it("ShouldReadTheSameLineAgainAfterASilentEvent", async () => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const randomTimeoutMilliseconds = createRandomNumber();
    const randomText = createRandomString();
    const expectedEngineEvents: EngineEvent[] = [{ kind: "silent" }, { kind: "other", text: randomText }];
    let answerLine: (line: IteratorResult<string, undefined>) => void = () => {};
    tests.processBrokerMock.readProcessLine.mockReturnValue(new Promise((resolve) => (answerLine = resolve)));
    tests.timeBrokerMock.delay.mockResolvedValueOnce().mockReturnValue(createPendingPromise());

    // when
    const firstEngineEvent = await tests.engineService.retrieveEngineEvent(randomTimeoutMilliseconds);
    answerLine({ done: false, value: randomText });
    const secondEngineEvent = await tests.engineService.retrieveEngineEvent(randomTimeoutMilliseconds);

    // then
    expect([firstEngineEvent, secondEngineEvent]).toEqual(expectedEngineEvents);
    expect(tests.processBrokerMock.readProcessLine).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.delay).toHaveBeenCalledTimes(2);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.readProcessLine, tests.timeBrokerMock.delay]);
  });

  it("ShouldRetrieveEndedEventIfOutputEnds", async () => {
    // given
    const tests = createEngineServiceTests();
    await startEngine(tests);
    const randomExitCode = createRandomNumber(0, 255);
    const expectedEngineEvent: EngineEvent = { kind: "ended", exitCode: randomExitCode };
    tests.processBrokerMock.readProcessLine.mockResolvedValue({ done: true, value: undefined });
    tests.processBrokerMock.waitForProcessExit.mockResolvedValue(randomExitCode);
    tests.timeBrokerMock.delay.mockReturnValue(createPendingPromise());

    // when
    const actualEngineEvent = await tests.engineService.retrieveEngineEvent(createRandomNumber());

    // then
    expect(actualEngineEvent).toEqual(expectedEngineEvent);
    expect(tests.processBrokerMock.readProcessLine).toHaveBeenCalledTimes(1);
    expect(tests.processBrokerMock.waitForProcessExit).toHaveBeenCalledTimes(1);
    expect(tests.timeBrokerMock.delay).toHaveBeenCalledTimes(1);
    verifyNoOtherCalls(tests, [tests.processBrokerMock.readProcessLine, tests.processBrokerMock.waitForProcessExit, tests.timeBrokerMock.delay]);
  });
});

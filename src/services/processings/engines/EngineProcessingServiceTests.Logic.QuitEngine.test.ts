import { describe, expect, it } from "vitest";

import {
  createEngineProcessingServiceTests,
  createRandomNumber,
  startEngine,
  verifyNoOtherCalls,
} from "./EngineProcessingServiceTests.js";

function createRandomEngineQuit(): { quitWaitMilliseconds: number; terminateWaitMilliseconds: number; killWaitMilliseconds: number } {
  return {
    quitWaitMilliseconds: createRandomNumber(),
    terminateWaitMilliseconds: createRandomNumber(),
    killWaitMilliseconds: createRandomNumber(),
  };
}

describe("EngineProcessingService.quitEngine", () => {
  it("ShouldQuitEngine", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const inputEngineQuit = createRandomEngineQuit();
    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValue(true);

    // when
    await tests.engineProcessingService.quitEngine(inputEngineQuit);

    // then
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["quit"]]);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.waitForEngineExit.mock.calls).toEqual([[inputEngineQuit.quitWaitMilliseconds]]);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.waitForEngineExit,
    ]);
  });

  it("ShouldTerminateEngineIfItDoesNotQuit", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const inputEngineQuit = createRandomEngineQuit();
    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.signalEngine.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    // when
    await tests.engineProcessingService.quitEngine(inputEngineQuit);

    // then
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["quit"]]);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.signalEngine.mock.calls).toEqual([["terminate"]]);

    expect(tests.engineServiceMock.waitForEngineExit.mock.calls).toEqual([
      [inputEngineQuit.quitWaitMilliseconds],
      [inputEngineQuit.terminateWaitMilliseconds],
    ]);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.signalEngine,
      tests.engineServiceMock.waitForEngineExit,
    ]);
  });

  it("ShouldKillEngineIfItDoesNotTerminate", async () => {
    // given
    const tests = createEngineProcessingServiceTests();
    await startEngine(tests);
    const inputEngineQuit = createRandomEngineQuit();
    tests.engineServiceMock.sendControl.mockResolvedValue();
    tests.engineServiceMock.endEngineInput.mockResolvedValue();
    tests.engineServiceMock.signalEngine.mockResolvedValue();
    tests.engineServiceMock.waitForEngineExit.mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    // when
    await tests.engineProcessingService.quitEngine(inputEngineQuit);

    // then
    expect(tests.engineServiceMock.sendControl.mock.calls).toEqual([["stop"], ["quit"]]);
    expect(tests.engineServiceMock.endEngineInput).toHaveBeenCalledTimes(1);
    expect(tests.engineServiceMock.signalEngine.mock.calls).toEqual([["terminate"], ["kill"]]);

    expect(tests.engineServiceMock.waitForEngineExit.mock.calls).toEqual([
      [inputEngineQuit.quitWaitMilliseconds],
      [inputEngineQuit.terminateWaitMilliseconds],
      [inputEngineQuit.killWaitMilliseconds],
    ]);

    verifyNoOtherCalls(tests, [
      tests.engineServiceMock.sendControl,
      tests.engineServiceMock.endEngineInput,
      tests.engineServiceMock.signalEngine,
      tests.engineServiceMock.waitForEngineExit,
    ]);
  });

  it("ShouldNotQuitEngineIfItIsNotStarted", async () => {
    // given
    const tests = createEngineProcessingServiceTests();

    // when
    await tests.engineProcessingService.quitEngine(createRandomEngineQuit());

    // then
    verifyNoOtherCalls(tests, []);
  });
});

import { describe, expect, it } from "vitest";

import { createEngineServiceTests, createRandomString, line } from "./EngineServiceTests.js";

describe("EngineService start logic", () => {
  it("ShouldStartEngineWithServeAndReportReadyAsync", async () => {
    // given
    const { processBrokerMock, engineService, loggingBrokerMock } = createEngineServiceTests([
      line("strata serve: loading pack"),
      line("INFO engine=0.1.84 kv=q8_0"),
      line("INFO expert_slots=4448"),
      line("READY 65536 stop hold holdb"),
    ]);

    const executablePath = createRandomString();
    const pack = createRandomString();

    // when
    const ready = await engineService.startEngine({
      executablePath,
      arguments: ["--native", pack, "--max-context", "65536"],
      standardErrorPath: "/tmp/strata.log",
    });

    // then
    expect(processBrokerMock.startProcess).toHaveBeenCalledWith({
      executablePath,
      arguments: ["--serve", "--native", pack, "--max-context", "65536"],
      standardErrorPath: "/tmp/strata.log",
    });

    expect(ready).toEqual({
      maxContext: 65536,
      capabilities: ["stop", "hold", "holdb"],
      information: { engine: "0.1.84", kv: "q8_0", expert_slots: "4448" },
      processId: 4242,
    });

    expect(engineService.isRunning()).toBe(true);
    expect(loggingBrokerMock.logError).not.toHaveBeenCalled();
  });

  it("ShouldKeepWaitingWhileEngineShowsSignsOfLifeAsync", async () => {
    // given
    const { engineService, timeBrokerMock, processHandleMock } = createEngineServiceTests([
      line("loading 10%"),
      line("loading 60%"),
      line("READY 8192"),
    ]);

    // Each line comes 40 s after the last, inside a 60 s window, 120 s in all.
    let now = 0;
    timeBrokerMock.nowMilliseconds.mockImplementation(() => (now += 20_000));

    // when
    const ready = await engineService.startEngine({
      executablePath: createRandomString(),
      arguments: [],
      readinessWindowMilliseconds: 60_000,
    });

    // then
    expect(ready.maxContext).toBe(8192);
    expect(processHandleMock.kill).not.toHaveBeenCalled();
  });

  it("ShouldQuitEngineWithStopQuitAndClosedInputAsync", async () => {
    // given
    const { engineService, processHandleMock } = createEngineServiceTests();
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });

    // when
    await engineService.quitEngine();

    // then
    expect(processHandleMock.writeLine).toHaveBeenCalledWith("STOP\nQUIT");
    expect(processHandleMock.closeInput).toHaveBeenCalledTimes(1);
    expect(processHandleMock.terminate).not.toHaveBeenCalled();
    expect(processHandleMock.kill).not.toHaveBeenCalled();
    expect(engineService.isRunning()).toBe(false);
  });

  it("ShouldTerminateThenKillAnEngineThatWillNotQuitAsync", async () => {
    // given
    const { engineService, processHandleMock } = createEngineServiceTests();
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });
    processHandleMock.waitForExit.mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    // when
    await engineService.quitEngine({ quitWaitMilliseconds: 1, terminateWaitMilliseconds: 1, killWaitMilliseconds: 1 });

    // then
    expect(processHandleMock.terminate).toHaveBeenCalledTimes(1);
    expect(processHandleMock.kill).toHaveBeenCalledTimes(1);
    expect(processHandleMock.waitForExit.mock.calls).toEqual([[1], [1], [1]]);
  });

  it("ShouldDoNothingWhenQuittingAnEngineThatIsNotThereAsync", async () => {
    // given
    const { engineService, processHandleMock } = createEngineServiceTests();

    // when
    await engineService.quitEngine();

    // then
    expect(processHandleMock.writeLine).not.toHaveBeenCalled();
  });
});

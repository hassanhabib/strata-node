import { describe, expect, it } from "vitest";

import { createEngineServiceTests, createRandomString, createRandomTokenIds, line } from "./EngineServiceTests.js";

describe("EngineService generation logic", () => {
  it("ShouldSendGenerationLineAsync", async () => {
    // given
    const { engineService, processHandleMock } = createEngineServiceTests();
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });
    const tokenIds = createRandomTokenIds();

    // when
    await engineService.sendGeneration({
      tokenIds,
      maxNewTokens: 128,
      sampling: { temperature: 0.7, topP: 0.95, topK: 20, seed: 7 },
    });

    // then
    expect(processHandleMock.writeLine).toHaveBeenCalledWith(
      `GEN 128 temperature=0.7 top_p=0.95 top_k=20 seed=7 ${tokenIds.join(",")}`,
    );
  });

  it("ShouldSendStopLineAsync", async () => {
    // given
    const { engineService, processHandleMock } = createEngineServiceTests();
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });

    // when
    await engineService.sendStop();

    // then
    expect(processHandleMock.writeLine).toHaveBeenCalledWith("STOP");
  });

  it("ShouldReadEngineLinesAsEventsAsync", async () => {
    // given
    const { engineService } = createEngineServiceTests([
      line("READY 4096 stop"),
      line("PP 512 1024 210.5"),
      line("T 151643"),
      line("DONE 1 1024 401.2 12.5 stop 0 0 0"),
    ]);

    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });

    // when
    const events = [
      await engineService.readEvent(10),
      await engineService.readEvent(10),
      await engineService.readEvent(10),
      await engineService.readEvent(10),
    ];

    // then
    expect(events).toEqual([
      { kind: "progress", readTokens: 512, totalTokens: 1024 },
      { kind: "token", tokenId: 151643 },
      {
        kind: "done",
        outcome: {
          generatedTokens: 1,
          promptTokens: 1024,
          promptMilliseconds: 401.2,
          decodeMilliseconds: 12.5,
          finishReason: "stop",
          draftsAccepted: 0,
          draftsOffered: 0,
          reusedTokens: 0,
          fields: {},
        },
      },
      { kind: "ended", exitCode: 0 },
    ]);
  });

  it("ShouldReadSilenceWhenEngineSaysNothingAsync", async () => {
    // given
    const { engineService, processHandleMock } = createEngineServiceTests();
    await engineService.startEngine({ executablePath: createRandomString(), arguments: [] });
    processHandleMock.readLine.mockResolvedValueOnce({ kind: "timeout" });

    // when
    const event = await engineService.readEvent(10);

    // then
    expect(event).toEqual({ kind: "silent" });
    expect(processHandleMock.readLine).toHaveBeenLastCalledWith(10);
  });
});

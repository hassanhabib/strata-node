import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { GenerationOrchestrationDependencyException } from "../../models/orchestrations/generations/exceptions/GenerationOrchestrationDependencyException.js";
import { GenerationOrchestrationDependencyValidationException } from "../../models/orchestrations/generations/exceptions/GenerationOrchestrationDependencyValidationException.js";
import { StrataEngine } from "./StrataEngine.js";

// A launcher script that runs the fake engine with Node, so the engine service starts it the way it
// starts the real one: `<executable> --serve <arguments>`.
const FAKE_ENGINE = fileURLToPath(new URL("./fixtures/fake-engine", import.meta.url));

function startFake(extra: string[] = []): Promise<StrataEngine> {
  return StrataEngine.start({
    executablePath: FAKE_ENGINE,
    arguments: extra,
    environment: { ...process.env } as Record<string, string>,
    readinessWindowMilliseconds: 10_000,
  });
}

describe.skipIf(process.platform === "win32")("StrataEngine end to end", () => {
  let engine: StrataEngine | undefined;

  afterEach(async () => {
    await engine?.close({ quitWaitMilliseconds: 2_000 });
    engine = undefined;
  });

  it("ShouldStartGenerateAndCloseAsync", async () => {
    engine = await startFake();
    expect(engine.maxContext).toBe(4096);
    expect(engine.ready.capabilities).toEqual(["stop", "hold"]);
    expect(engine.ready.information).toEqual({ engine: "fake", kv: "q8_0" });

    const result = await engine.generateAll({ tokenIds: [1, 2, 3], maxNewTokens: 5 });

    expect(result.tokenIds).toEqual([1001, 1002, 1003, 1001, 1002]);
    expect(result.outcome.finishReason).toBe("length");
    expect(result.outcome.generatedTokens).toBe(5);

    await engine.close();
    expect(engine.isRunning).toBe(false);
  });

  it("ShouldStopWhenCallerBreaksAndServeTheNextRequestCleanlyAsync", async () => {
    engine = await startFake();
    const stream = engine.generate({ tokenIds: [7], maxNewTokens: 1000 });
    const seen: number[] = [];

    for await (const tokenId of stream) {
      seen.push(tokenId);

      if (seen.length === 3) {
        break;
      }
    }

    await expect(stream.outcome).rejects.toThrow("stopped before the engine finished");

    const next = await engine.generateAll({ tokenIds: [5, 6], maxNewTokens: 2 });
    expect(next.tokenIds).toEqual([1005, 1006]);
  });

  it("ShouldEndWithCancelWhenAbortedAsync", async () => {
    engine = await startFake();
    const controller = new AbortController();
    const stream = engine.generate({ tokenIds: [9], maxNewTokens: 1000 }, { signal: controller.signal });
    let count = 0;

    for await (const tokenId of stream) {
      expect(tokenId).toBe(1009);
      count += 1;

      if (count === 2) {
        controller.abort();
      }
    }

    expect((await stream.outcome).finishReason).toBe("cancel");
  });

  it("ShouldRejectWhenEngineFailsToStartAsync", async () => {
    await expect(startFake(["--fail-start"])).rejects.toBeInstanceOf(GenerationOrchestrationDependencyException);
  });

  it("ShouldRejectPromptThatLeavesNoRoomAsync", async () => {
    engine = await startFake();
    const prompt = Array.from({ length: 4096 }, (_, index) => index);

    await expect(engine.generateAll({ tokenIds: prompt, maxNewTokens: 1 })).rejects.toBeInstanceOf(
      GenerationOrchestrationDependencyValidationException,
    );
  });
});


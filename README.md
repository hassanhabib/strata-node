# strata-node

Run the [Strata](https://github.com/Niko1221/Strata) mixture-of-experts inference engine from
Node.js.

Strata runs large MoE models on GPUs that cannot hold them, by keeping the most-used experts in
VRAM and the rest in RAM. It ships as a native engine with no library API. This package starts
that engine as a supervised child process and speaks its line protocol, behind a small typed API.

> **Independent project.** strata-node is not made by, endorsed by or affiliated with the Strata
> project. "Strata" names the engine this package drives.

- Zero runtime dependencies. Node 20 or later.
- No native build step. The engine is the binary Strata releases for each GPU family.
- Works anywhere Strata runs: Windows x64, Linux x64 and arm64, macOS on Apple Silicon, with
  CUDA, HIP, SYCL or Metal engines.

## Install

```
npm i strata-node
```

## Use

```ts
import { StrataEngine } from "strata-node";

const engine = await StrataEngine.start({
  executablePath: "/opt/strata/strata",
  arguments: ["--native", "/models/qwen4-35b-a3b/pack", "--max-context", "32768"],
  standardErrorPath: "/var/log/strata-engine.log",
});

console.log(engine.maxContext, engine.ready.information);

const stream = engine.generate(
  { tokenIds: promptTokenIds, maxNewTokens: 512, sampling: { temperature: 0.7, topP: 0.95 } },
  { signal: abortController.signal },
);

for await (const tokenId of stream) {
  process.stdout.write(detokenize(tokenId));
}

const outcome = await stream.outcome; // generatedTokens, promptMilliseconds, finishReason, ...

await engine.close();
```

`generateAll` returns every token id and the outcome at once.

### Token ids in, token ids out

The engine reads and writes **token ids**, not text, and it does not apply a chat template. Encode
the prompt with the model's own tokenizer and chat template, and decode the ids it streams back.
Any tokenizer that matches the model works, for example the one in `node-llama-cpp` loaded from
the same GGUF file.

### Stopping

An aborted signal, or breaking out of the `for await` loop, sends `STOP`. The engine ends the
request at its next boundary and this package reads it to the end of that request, so the next
request never sees an earlier one's lines. Requests on one engine run one at a time.

### Budgets

Nothing here has a fixed limit you cannot change. Each wait is an option, and each default is the
upstream server's own:

| Option | Default | What it bounds |
|---|---|---|
| `readinessWindowMilliseconds` | 15 min | A start with no sign of life. Every line the engine prints moves it. |
| `readinessCeilingMilliseconds` | 2 h | A whole start. |
| `silenceLimitMilliseconds` (per generation) | 5 min | A request with no token and no prompt progress. |
| `quitWaitMilliseconds`, `terminateWaitMilliseconds`, `killWaitMilliseconds` | 20 s, 5 s, 20 s | Each step of `close`. |

## Getting the engine

Strata publishes ready-made engines per GPU family on its
[releases page](https://github.com/Niko1221/Strata/releases), with a `SHA256SUMS.txt`. Check an
archive before you unpack or run it:

```ts
import { verifyEngineArtifact } from "strata-node";

await verifyEngineArtifact({
  artifactPath: "/downloads/strata-0.1.84-linux-x86_64-cuda13.tar.gz",
  fileName: "strata-0.1.84-linux-x86_64-cuda13.tar.gz",
  checksumsText: await (await fetch(sumsUrl)).text(),
});
```

A host that builds the engine itself, or keeps its own manifest, passes `expectedSha256` instead.

## Errors

Every failure leaves as one of three kinds, each wrapping the specific cause:

- `GenerationOrchestrationDependencyValidationException`: the request broke a rule (an empty
  prompt, a prompt that fills the context, a bad sampling value) or the engine refused it.
- `GenerationOrchestrationDependencyException`: the engine would not start, ended, went silent or
  failed fatally.
- `GenerationOrchestrationServiceException`: anything else.

## Version pinning

Strata's line protocol is internal to Strata and changes between engine builds. Each release of
this package names the Strata release it was written and tested against (`STRATA_UPSTREAM_TAG`,
`STRATA_UPSTREAM_COMMIT`). Pin an engine build, and move the pin deliberately with your tests.

## Not covered yet

- Strata's batch slots (`--batch`, `BGEN`), several requests at once on one engine.
- Images, logprobs, hold budgets and conversation cache save and restore.
- Downloading engines. The host fetches the archive; this package checks it.

## Design

The code follows [The Standard](https://github.com/hassanhabib/The-Standard): brokers wrap the
process, the clock, hashing and logging as primitives; a foundation service owns the engine's
line protocol and validation; an orchestration service runs a generation; `StrataEngine` is the
door. Every tier maps its failures into its own validation, dependency and service exceptions.

## License

MIT. See `LICENSE` and `THIRD_PARTY_NOTICES.md`.


// The engine's line protocol on standard input and output, as the upstream server speaks it
// (terminal/serve/server.py at the pinned commit). The engine is started with `--serve`, prints
// INFO lines and then `READY <context> [capabilities]`, takes `GEN <max new> [key=value ...] <ids>`,
// answers with `PP` (prompt progress), `T <id>` per token and one `DONE` line, or an `ERR` line
// when it refuses. `STOP` ends a running generation at its next boundary, `QUIT` ends the engine.
export const SERVE_ARGUMENT = "--serve";


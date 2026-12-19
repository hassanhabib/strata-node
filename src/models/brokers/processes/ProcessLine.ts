// One read from a process's standard output: a line, nothing within the wait, or the end of the
// output (the process closed it, normally because it exited).
export type ProcessLine =
  | { readonly kind: "line"; readonly text: string }
  | { readonly kind: "timeout" }
  | { readonly kind: "ended"; readonly exitCode: number | null };

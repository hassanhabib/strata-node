// A stand-in for the Strata engine that speaks its line protocol, for acceptance tests of the
// real brokers. GEN answers with the prompt's ids plus 1000, one token every 5 ms, up to the asked
// count; STOP ends it with "cancel"; a prompt holding 666 is refused and 777 fails fatally.
import { createInterface } from "node:readline";

if (process.argv[2] !== "--serve") {
  process.stderr.write("expected --serve\n");
  process.exit(2);
}

if (process.argv.includes("--fail-start")) {
  console.log("ERR cudaMalloc failed: out of memory");
  process.exit(3);
}

const out = (line) => process.stdout.write(`${line}\n`);
out("strata serve: loading");
out("INFO engine=fake kv=q8_0");
out("READY 4096 stop hold");

let running = null;
const reader = createInterface({ input: process.stdin });

reader.on("line", (line) => {
  if (line === "STOP") {
    if (running) running.stopped = true;
    return;
  }

  if (line === "QUIT") {
    process.exit(0);
  }

  if (line.startsWith("GEN ")) {
    const fields = line.split(" ");
    const max = Number(fields[1]);
    const ids = fields[fields.length - 1].split(",").map(Number);

    if (ids.includes(666)) {
      out("ERR GEN: unknown token 666");
      return;
    }

    if (ids.includes(777)) {
      out("ERR verify: timed out at layer 7");
      return;
    }

    out(`PP ${ids.length} ${ids.length} 1.0`);
    const job = { stopped: false, sent: 0 };
    running = job;

    const tick = () => {
      if (job.stopped || job.sent >= max) {
        out(`DONE ${job.sent} ${ids.length} 1.0 2.0 ${job.stopped ? "cancel" : "length"} 0 0 0`);
        running = null;
        return;
      }

      out(`T ${1000 + (ids[job.sent % ids.length] ?? 0)}`);
      job.sent += 1;
      setTimeout(tick, 5);
    };

    setTimeout(tick, 5);
  }
});

reader.on("close", () => process.exit(0));

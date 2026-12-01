#!/usr/bin/env node
/**
 * Dev orchestrator — `pnpm dev`
 * Runs the Vite client (HMR, :5173) and the Express API (:8787) together,
 * prefixes their output and shuts both down cleanly.
 */
import { spawn } from "node:child_process";

const procs = [
  { name: "api", color: "\x1b[36m", cmd: "pnpm", args: ["dev:server"] },
  { name: "web", color: "\x1b[35m", cmd: "pnpm", args: ["dev:client"] },
];

const children = procs.map(({ name, color, cmd, args }) => {
  const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" });
  const prefix = `${color}[${name}]\x1b[0m `;
  const pipe = (stream, target) =>
    stream.on("data", (chunk) => {
      for (const line of String(chunk).split("\n")) if (line.trim()) target.write(prefix + line + "\n");
    });
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", (code) => {
    console.log(prefix + `process exited with code ${code}`);
  });
  return child;
});

const shutdown = () => {
  for (const child of children) child.kill("SIGTERM");
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

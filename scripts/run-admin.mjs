import { spawn } from "node:child_process";

const mode = process.argv[2] === "start" ? "start" : "dev";
const child = spawn("npx", ["next", mode, "-p", "3001"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, APP_SURFACE: "admin" },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});

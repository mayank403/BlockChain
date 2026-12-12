const { spawn } = require("child_process");
const http = require("http");

const isWin = process.platform === "win32";
const npxCmd = isWin ? "npx.cmd" : "npx";
const npmCmd = isWin ? "npm.cmd" : "npm";

function waitForRpc(url, retries = 30, delayMs = 500) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      attempts++;
      const req = http.request(
        url,
        { method: "POST", headers: { "Content-Type": "application/json" } },
        (res) => {
          if (res.statusCode === 200) {
            resolve();
          } else if (attempts < retries) {
            setTimeout(check, delayMs);
          } else {
            reject(new Error("RPC node did not become ready in time"));
          }
        }
      );
      req.on("error", () => {
        if (attempts < retries) {
          setTimeout(check, delayMs);
        } else {
          reject(new Error("RPC node did not become ready in time"));
        }
      });
      req.write(JSON.stringify({ jsonrpc: "2.0", method: "eth_blockNumber", params: [], id: 1 }));
      req.end();
    };
    check();
  });
}

function runSync(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", shell: isWin });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code}`));
    });
  });
}

async function main() {
  console.log("Starting local Hardhat node...");
  const nodeProc = spawn(npxCmd, ["hardhat", "node"], {
    stdio: "inherit",
    shell: isWin,
  });

  const cleanup = () => {
    nodeProc.kill();
    process.exit(0);
  };
  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);

  await waitForRpc("http://127.0.0.1:8545");
  console.log("Hardhat node is ready. Deploying ChainFund contract...");

  await runSync(npxCmd, ["hardhat", "run", "scripts/deploy.js", "--network", "localhost"]);

  console.log("Starting Vite frontend on http://localhost:5173 ...");
  const viteProc = spawn(npmCmd, ["--prefix", "frontend", "run", "dev"], {
    stdio: "inherit",
    shell: isWin,
  });

  viteProc.on("exit", (code) => {
    nodeProc.kill();
    process.exit(code || 0);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

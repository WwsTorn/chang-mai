import process from "node:process";

function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", () => resolve(""));
  });
}

function respond(obj) {
  process.stdout.write(JSON.stringify(obj));
}

function checkCommand(cmd) {
  if (!cmd) return null;

  // 1. Direct push to main
  if (/\bgit\s+push\b/i.test(cmd) && /\bmain\b/i.test(cmd) && !/--dry-run\b/i.test(cmd)) {
    return "Blocked by safety-guard: do not push directly to main (use a feature branch + PR).";
  }

  // 2. Force push
  if (/\bgit\s+push\b[^\r\n]*(\s--force(\s|$)|\s-f(\s|$))/i.test(cmd)) {
    return "Blocked by safety-guard: force push is disabled.";
  }

  // 3. Destructive git reset/clean
  if (
    /\bgit\s+reset\s+--hard\b/i.test(cmd) ||
    /\bgit\s+clean\s+-[a-z]*f[a-z]*d/i.test(cmd) ||
    /\bgit\s+clean\s+-[a-z]*d[a-z]*f/i.test(cmd)
  ) {
    return "Blocked by safety-guard: destructive git reset/clean requires manual execution.";
  }

  // 4. Destructive DB/volume wipe
  if (
    /\bprisma\s+migrate\s+reset\b/i.test(cmd) ||
    /\bdrop\s+(database|table)\b/i.test(cmd) ||
    /\bdocker\s+compose\s+down\b[^\r\n]*(\s-v(\s|$)|\s--volumes(\s|$))/i.test(cmd)
  ) {
    return "Blocked by safety-guard: destructive database/volume wipe requires manual execution.";
  }

  // 5. Host reboot/root delete
  if (
    /\b(shutdown|restart-computer|stop-computer)\b/i.test(cmd) ||
    /\brm\s+-rf\s+(\/|~|\*)/i.test(cmd) ||
    /\bremove-item\b[^\r\n]*-recurse[^\r\n]*\b[a-z]:\\(\s|$|['"])/i.test(cmd)
  ) {
    return "Blocked by safety-guard: destructive host/system command blocked.";
  }

  return null;
}

const raw = await readStdin();
let payload;
try {
  payload = raw ? JSON.parse(raw) : null;
} catch {
  respond({ decision: "allow" });
  process.exit(0);
}

const cmd = String(payload?.toolCall?.args?.CommandLine ?? payload?.toolCall?.args?.command ?? "");
const denyReason = checkCommand(cmd);

if (denyReason) {
  respond({ decision: "deny", reason: denyReason });
} else {
  respond({ decision: "allow" });
}
process.exit(0);

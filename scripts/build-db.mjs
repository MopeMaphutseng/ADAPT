import { spawnSync } from "node:child_process";

const role = process.env.SITE_ROLE ?? "public";

if (role === "admin") {
  console.log("[build] skipping migrate deploy for admin project");
} else {
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  const result = spawnSync(npx, ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
  });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  process.exitCode = result.status ?? 1;
}

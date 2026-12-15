import { spawnSync } from "node:child_process";

const role = process.env.SITE_ROLE ?? "public";

if (role === "admin") {
  console.log("[build] skipping migrate deploy for admin project");
} else {
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  const result = spawnSync(npx, ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
  });
  if (result.error || result.status !== 0) {
    console.warn(
      "[build] migrate deploy did not complete; continuing",
      result.error ?? `exit ${result.status ?? "unknown"}`,
    );
  }
}

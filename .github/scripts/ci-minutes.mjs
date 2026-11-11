#!/usr/bin/env node
// Billable minutes of the ci workflow (LLS-16), counted the way GitHub bills
// a Linux runner: each job from started_at to completed_at, rounded up to a
// whole minute. A skipped job never gets a runner and bills nothing. The
// /actions/runs/{id}/timing endpoint reports 0 billable minutes for this repo
// and cannot measure this (founder measurement 2026-11-10).
//
// Usage:
//   node .github/scripts/ci-minutes.mjs [--since 2026-11-10T00:00:00Z] [--limit N]
//       completed ci runs created at or after --since, at most the newest N
//   node .github/scripts/ci-minutes.mjs --sum
//       reads one job per line on stdin, as JSON with run, name, started_at,
//       completed_at and conclusion; the tests use this
// Tests: .github/scripts/ci-minutes.test.sh.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

function gh(args) {
  const result = spawnSync("gh", args, { encoding: "utf8", maxBuffer: 64 << 20 });
  if (result.error || result.status !== 0) {
    throw new Error(`gh ${args.join(" ")}: ${result.error?.message ?? result.stderr}`);
  }
  return result.stdout;
}

function liveJobs(since, limit) {
  const listed = JSON.parse(
    gh(["run", "list", "--workflow", "ci.yml", "--limit", "1000", "--json", "databaseId,createdAt,status"]),
  );
  if (listed.length === 1000) console.error("warning: 1000 runs listed, the cap; older runs in the window may be missing");
  const runs = listed
    .filter((run) => run.status === "completed" && (!since || run.createdAt >= since))
    .slice(0, limit ?? Infinity);
  const repo = gh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]).trim();
  return runs.flatMap((run) =>
    // filter=all asks for the jobs of every attempt, since a re-run bills
    // again. Unverified: no run of this repo has been re-run, so the count
    // was the same with and without it (378 jobs, 2026-11-10).
    gh(["api", "--paginate", `repos/${repo}/actions/runs/${run.databaseId}/jobs?per_page=100&filter=all`, "--jq", ".jobs[]"])
      .split("\n")
      .filter(Boolean)
      .map((line) => ({ run: run.databaseId, ...JSON.parse(line) })),
  );
}

function sum(jobs) {
  const perJob = new Map();
  const runs = new Set();
  let total = 0;
  let unbilled = 0;
  for (const job of jobs) {
    if (job.conclusion === "skipped" || !job.started_at || !job.completed_at) {
      unbilled += 1;
      continue;
    }
    const seconds = (Date.parse(job.completed_at) - Date.parse(job.started_at)) / 1000;
    if (!Number.isFinite(seconds)) throw new Error(`unreadable times in ${JSON.stringify(job)}`);
    const minutes = Math.ceil(seconds / 60);
    const entry = perJob.get(job.name) ?? { minutes: 0, jobs: 0 };
    entry.minutes += minutes;
    entry.jobs += 1;
    perJob.set(job.name, entry);
    runs.add(job.run);
    total += minutes;
  }
  const lines = [...perJob.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, e]) => `${name.padEnd(8)} ${e.minutes} min over ${e.jobs} jobs, ${(e.minutes / e.jobs).toFixed(1)} avg`);
  const perRun = runs.size ? (total / runs.size).toFixed(1) : "0.0";
  lines.push(`total ${total} min over ${runs.size} runs, ${perRun} per run`);
  lines.push(`not billed: ${unbilled} jobs (skipped or never started)`);
  return lines.join("\n");
}

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i === -1) return undefined;
  if (args[i + 1] === undefined || args[i + 1].startsWith("--")) {
    console.error(`${name} needs a value`);
    process.exit(2);
  }
  return args[i + 1];
};
const since = flag("--since");
const limit = flag("--limit");
if (limit !== undefined && !(Number.isInteger(Number(limit)) && Number(limit) > 0)) {
  console.error(`--limit takes a whole number above 0, not ${limit}`);
  process.exit(2);
}
const jobs = args.includes("--sum")
  ? readFileSync(0, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  : liveJobs(since, limit && Number(limit));
console.log(sum(jobs));

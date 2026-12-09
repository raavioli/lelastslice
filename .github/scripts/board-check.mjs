#!/usr/bin/env node
// Board check, run by CI when a person starts the workflow.
// Usage: node .github/scripts/board-check.mjs [repo root]
// Test: bash .github/scripts/board-check.test.sh
//
// Fails when any board file breaks markdownlint, when backlog doctor finds a
// problem (such as a duplicate id), when backlog/config.yml cannot be read or
// its statuses line is not JSON, when a ticket has a status the config does
// not list, when a dependency or parent names a ticket that is not on the
// board, when an open ticket that is not an epic has no area label, or when
// an open ticket carries the founder, decision or review label.
// Backlog.md 1.57.4 refuses some unknown statuses, dependencies and parents
// when the CLI writes a ticket, but not on every route, and its task list
// and doctor accept a file that has them; nothing in the CLI checks labels
// (measured 2026-11-27, LLS-60).
//
// The board holds code tickets and course content tickets (doc-1). The
// content area is the founder ruling of 2026-11-25 (LLS-60).
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const AREAS = ["web", "server", "deploy", "packages", "tooling", "content"];
const NOT_TICKETS = ["founder", "decision", "review"];

const root = process.argv[2] ?? process.cwd();
const problems = [];

function run(command, args) {
  return spawnSync(command, args, { cwd: root, encoding: "utf8" });
}

function ran(name, result) {
  if (result.error) {
    problems.push(`${name} could not run: ${result.error.message}`);
    return false;
  }
  if (result.status !== 0) {
    problems.push(`${name} failed:\n${result.stdout}${result.stderr}`);
    return false;
  }
  return true;
}

ran("markdownlint", run("markdownlint-cli2", ["backlog/**/*.md"]));
ran("backlog doctor", run("backlog", ["doctor"]));

let config = "";
let configReadable = true;
try {
  config = readFileSync(join(root, "backlog/config.yml"), "utf8");
} catch {
  problems.push("backlog/config.yml cannot be read");
  configReadable = false;
}
let statuses = [];
if (configReadable) {
  const statusLine = config.match(/^statuses:\s*(\[.*\])\s*$/m);
  let statusesUnreadable = false;
  if (statusLine) {
    try {
      statuses = JSON.parse(statusLine[1]);
    } catch {
      problems.push("backlog/config.yml statuses line cannot be parsed"); // rule: statuses-line-must-parse
      statusesUnreadable = true;
    }
  }
  if (!statusesUnreadable && !Array.isArray(statuses)) statuses = [];
  if (!statusesUnreadable && statuses.length === 0) {
    problems.push("backlog/config.yml lists no statuses");
  }
}

// Ids of tickets that left the task list but still count as on the board.
function idsIn(folder) {
  const dir = join(root, "backlog", folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => readFileSync(join(dir, name), "utf8").match(/^id:\s*(\S+)\s*$/m))
    .filter(Boolean)
    .map((match) => match[1].toUpperCase());
}

const list = run("backlog", ["task", "list", "--json"]);
let tickets = [];
if (ran("backlog task list", list)) {
  const ids = JSON.parse(list.stdout).tasks.map((task) => task.id);
  for (const id of ids) {
    const view = run("backlog", ["task", "view", id, "--json"]);
    if (ran(`backlog task view ${id}`, view)) {
      tickets.push(JSON.parse(view.stdout).task);
    }
  }
}

const known = new Set([
  ...tickets.map((ticket) => ticket.id.toUpperCase()),
  ...idsIn("completed"),
  ...idsIn("archive/tasks"),
]);

for (const ticket of tickets) {
  if (!statuses.includes(ticket.status)) {
    problems.push(
      `${ticket.id} has status '${ticket.status}', not one of: ${statuses.join(", ")}`,
    );
  }
  for (const dependency of ticket.dependencies ?? []) {
    if (!known.has(dependency.toUpperCase())) {
      problems.push(`${ticket.id} depends on ${dependency}, which is not on the board`);
    }
  }
  if (ticket.status !== "Done") {
    const labels = ticket.labels ?? [];
    if (ticket.type !== "epic" && !labels.some((label) => AREAS.includes(label))) {
      problems.push(`${ticket.id} has no area label, one of: ${AREAS.join(", ")}`);
    }
    for (const label of NOT_TICKETS.filter((name) => labels.includes(name))) {
      problems.push(`${ticket.id} carries the ${label} label, which marks work that is not a ticket (doc-1)`);
    }
  }
  const parent = ticket.parentTaskId;
  if (parent && !known.has(parent.toUpperCase())) {
    problems.push(`${ticket.id} has parent ${parent}, which is not on the board`);
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`board check: ${problem}`);
  process.exit(1);
}
console.log(`board check passed: ${tickets.length} tickets`);

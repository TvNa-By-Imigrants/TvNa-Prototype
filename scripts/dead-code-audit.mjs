#!/usr/bin/env node
// Dead-code audit for the client (from T10, run in CI).
//
// Usage (from the repo root):
//   node scripts/dead-code-audit.mjs [path/to/checkout]
//
// Read-only. It reports two sets:
//   1. files unreachable from src/main.tsx (catches files nothing imports);
//      any of these fails the run;
//   2. files whose every export is named nowhere else (catches files reached
//      only through an `export *` barrel). Advisory: it matches names, so
//      confirm each candidate with grep before deleting.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs"
import { join, resolve, dirname, relative } from "node:path"

const ROOT = resolve(process.argv[2] ?? process.cwd())
const CLIENT = join(ROOT, "apps/client")
const SRC = join(CLIENT, "src")

if (!existsSync(SRC)) {
  console.error(`Not a TvNa checkout: ${SRC} does not exist`)
  process.exit(1)
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(p)
  }
  return out
}

const srcFiles = walk(SRC)

const CACHE = new Map()
const text = (f) => {
  if (!CACHE.has(f)) CACHE.set(f, readFileSync(f, "utf8"))
  return CACHE.get(f)
}
const rel = (p) => relative(ROOT, p)

const FROM_RE = /(?:^|\n)\s*(?:import|export)\s[\s\S]{0,400}?from\s+['"]([^'"]+)['"]/g
const SIDE_RE = /(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g
const DYN_RE = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g
const RES = [FROM_RE, SIDE_RE, DYN_RE]

function resolveSpec(fromFile, spec) {
  let base
  if (spec.startsWith("@/")) base = join(SRC, spec.slice(2))
  else if (spec.startsWith(".")) base = resolve(dirname(fromFile), spec)
  else return null
  for (const c of [base, base + ".ts", base + ".tsx", join(base, "index.ts"), join(base, "index.tsx")])
    if (existsSync(c) && statSync(c).isFile()) return c
  return null
}

const graph = new Map()
for (const f of srcFiles) {
  const deps = new Set()
  const source = text(f)
  for (const re of RES)
    for (const m of source.matchAll(re)) {
      const target = resolveSpec(f, m[1])
      if (target && target !== f) deps.add(target)
    }
  graph.set(f, deps)
}

const reachable = new Set()
const queue = [join(SRC, "main.tsx")]
while (queue.length) {
  const f = queue.pop()
  if (reachable.has(f)) continue
  reachable.add(f)
  for (const d of graph.get(f) ?? []) if (!reachable.has(d)) queue.push(d)
}

const lines = (f) => text(f).split("\n").length
const unreachable = srcFiles.filter((f) => !reachable.has(f))
const AMBIENT = [".d.ts"]

console.log(`root: ${ROOT}`)
console.log(`source files: ${srcFiles.length}, reachable from main.tsx: ${reachable.size}\n`)

console.log("### 1. unreachable from main.tsx ###")
let lines1 = 0
let dead = 0
for (const f of unreachable.sort()) {
  if (AMBIENT.some((ext) => rel(f).endsWith(ext))) {
    console.log(`${String(lines(f)).padStart(5)}  ${rel(f)}  (ambient declaration, not dead)`)
    continue
  }
  dead += 1
  lines1 += lines(f)
  console.log(`${String(lines(f)).padStart(5)}  ${rel(f)}`)
}
console.log(`-- ${dead} files, ${lines1} lines\n`)
if (dead) process.exitCode = 1

function exportedNames(f) {
  const source = text(f)
  const names = new Set()
  for (const m of source.matchAll(
    /(?:^|\n)\s*export\s+(?:async\s+)?(?:const|let|var|function|class|enum)\s+([A-Za-z0-9_$]+)/g,
  ))
    names.add(m[1])
  for (const m of source.matchAll(/(?:^|\n)\s*export\s+(?:type|interface)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1])
  for (const m of source.matchAll(/export\s*\{([^}]*)\}/g))
    for (const part of m[1].split(",")) if (part.trim()) names.add(part.split(/\bas\b/).pop().trim())
  const def = source.match(/export\s+default\s+(?:async\s+)?(?:function|class)\s+([A-Za-z0-9_$]+)/)
  if (def) names.add(def[1])
  return [...names]
}

function refsOutside(name, exclude) {
  const re = new RegExp(`\\b${name.replace(/\$/g, "\\$")}\\b`, "g")
  let n = 0
  for (const f of srcFiles) if (f !== exclude) n += (text(f).match(re) ?? []).length
  return n
}

console.log("### 2. every export named nowhere else (barrel-hidden dead files) ###")
let files2 = 0
let lines2 = 0
for (const f of srcFiles.sort()) {
  if (rel(f).endsWith("routeTree.gen.ts") || AMBIENT.some((ext) => rel(f).endsWith(ext))) continue
  const names = exportedNames(f)
  if (!names.length) continue
  if (names.every((n) => refsOutside(n, f) === 0)) {
    files2 += 1
    lines2 += lines(f)
    console.log(`${String(lines(f)).padStart(5)}  ${rel(f)}  [${names.join(", ")}]`)
  }
}
console.log(`-- ${files2} files, ${lines2} lines`)

console.log(
  "\nNote: a file reached only through an `export *` barrel appears here but not in set 1;",
)
console.log("a file with a name collision elsewhere can be missed by set 2. Use both sets + grep.")

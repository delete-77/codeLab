import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const CANDIDATE_STANDARDS = ['c++23', 'c++20', 'c++17', 'c++14', 'c++11', 'c++98'];

function detectSupportedStandards() {
  const supported = [];
  for (const std of CANDIDATE_STANDARDS) {
    try {
      const res = spawnSync('g++', [`-std=${std}`, '-x', 'c++', '-fsyntax-only', '-'], {
        input: '',
        stdio: ['pipe', 'ignore', 'ignore'],
        timeout: 4000,
      });
      if (res.status === 0) {
        supported.push(std);
      }
    } catch {
      // Skip unsupported or unavailable flag
    }
  }
  return supported;
}

// Ordered newest -> oldest
const SUPPORTED_STANDARDS = detectSupportedStandards();
const DEFAULT_STANDARD = SUPPORTED_STANDARDS.includes('c++20')
  ? 'c++20'
  : SUPPORTED_STANDARDS[0] || '';

export function getSupportedStandards() {
  return [...SUPPORTED_STANDARDS].reverse(); // oldest -> newest for UI dropdown
}

export function getDefaultStandard() {
  return DEFAULT_STANDARD || 'c++14';
}

export function resolveStandard(requested) {
  const want = typeof requested === 'string' ? requested.toLowerCase() : '';
  if (SUPPORTED_STANDARDS.length === 0) {
    return { standard: null, fallbackFrom: null };
  }
  if (SUPPORTED_STANDARDS.includes(want)) {
    return { standard: want, fallbackFrom: null };
  }
  return {
    standard: DEFAULT_STANDARD,
    fallbackFrom: want || null,
  };
}

const COMPILE_TIMEOUT_MS = 10_000;
const RUN_TIMEOUT_MS = 3_000;
const MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_CODE_BYTES = 128 * 1024;
const MAX_STDIN_BYTES = 64 * 1024;

// Simple concurrency guard so "Run All" stays smooth and safe
let activeRuns = 0;
const MAX_CONCURRENT = 4;
const waitQueue = [];

function acquireSlot() {
  if (activeRuns < MAX_CONCURRENT) {
    activeRuns += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    waitQueue.push(() => {
      activeRuns += 1;
      resolve();
    });
  });
}

function releaseSlot() {
  activeRuns = Math.max(0, activeRuns - 1);
  if (waitQueue.length > 0 && activeRuns < MAX_CONCURRENT) {
    const next = waitQueue.shift();
    next();
  }
}

function runProcess(cmd, args, { cwd, stdin = '', timeoutMs = 3000 } = {}) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    let stdout = Buffer.alloc(0);
    let stderr = Buffer.alloc(0);
    let truncated = false;
    let timedOut = false;
    let settled = false;

    const child = spawn(cmd, args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      detached: true,
      env: {
        PATH: process.env.PATH,
        LC_ALL: 'C',
      },
    });

    const killGroup = () => {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        try {
          child.kill('SIGKILL');
        } catch {
          // Process already exited
        }
      }
    };

    const timer = setTimeout(() => {
      timedOut = true;
      killGroup();
    }, timeoutMs);

    const finish = (exitCode, signal, spawnError) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
      resolve({
        stdout: stdout.toString('utf8'),
        stderr: stderr.toString('utf8'),
        exitCode,
        signal,
        spawnError: spawnError ? spawnError.message : null,
        timedOut,
        truncated,
        elapsedMs: Math.round(elapsedMs * 10) / 10,
      });
    };

    child.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_OUTPUT_BYTES) {
        const remaining = MAX_OUTPUT_BYTES - stdout.length;
        stdout = Buffer.concat([stdout, chunk.subarray(0, remaining)]);
        if (chunk.length > remaining) truncated = true;
      } else {
        truncated = true;
      }
    });

    child.stderr.on('data', (chunk) => {
      if (stderr.length < MAX_OUTPUT_BYTES) {
        const remaining = MAX_OUTPUT_BYTES - stderr.length;
        stderr = Buffer.concat([stderr, chunk.subarray(0, remaining)]);
        if (chunk.length > remaining) truncated = true;
      } else {
        truncated = true;
      }
    });

    child.on('error', (err) => finish(null, null, err));
    child.on('close', (code, signal) => finish(code, signal, null));

    if (stdin && stdin.length > 0) {
      child.stdin.on('error', () => {
        // Ignore EPIPE when program exits before reading stdin
      });
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

function parseDiagnostics(stderrText, srcFile) {
  const escaped = srcFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${escaped}:(\\d+):(\\d+):\\s*(fatal error|error|warning|note):\\s*(.*)$`, 'gm');
  const diagnostics = [];
  let match;
  while ((match = re.exec(stderrText)) !== null) {
    diagnostics.push({
      line: Number(match[1]),
      column: Number(match[2]),
      severity: match[3],
      message: match[4],
    });
  }
  return diagnostics;
}

function cleanCompilerOutput(stderrText, srcFile) {
  return stderrText.replaceAll(srcFile, 'main.cpp').trim();
}

function buildBeginnerHints(stderrText, code) {
  const hints = [];
  const lower = stderrText.toLowerCase();

  if (lower.includes("expected ';'") || lower.includes("expected ',' or ';'")) {
    hints.push("Looks like a missing semicolon (;) near the line mentioned above. In C++, statements end with ';'.");
  }
  if (lower.includes('was not declared in this scope')) {
    if (lower.includes("'cout'") || lower.includes("'cin'") || lower.includes("'endl'")) {
      hints.push("To use cout/cin/endl, include <iostream> and either write std::cout or add 'using namespace std;'.");
    } else if (lower.includes("'string'")) {
      hints.push("To use string, add '#include <string>' and use std::string (or 'using namespace std;').");
    } else if (lower.includes("'vector'")) {
      hints.push("To use vector, add '#include <vector>' and use std::vector (or 'using namespace std;').");
    } else {
      hints.push('A variable or function was used before it was declared — check spelling, capitalization, and headers.');
    }
  }
  if (lower.includes("undefined reference to `main'") || lower.includes('undefined reference to "main"')) {
    hints.push('Every standalone C++ program needs an int main() { ... } entry point.');
  }
  if (!/\bmain\s*\(/.test(code) && !lower.includes('undefined reference')) {
    hints.push('Tip: Each cell compiles as its own program, so wrap your code inside int main() { ... }.');
  }
  if (lower.includes("expected '}'")) {
    hints.push("A closing curly brace '}' is missing. Check that every '{' has a matching '}'.");
  }
  if (lower.includes('no matching function for call')) {
    hints.push('The arguments passed to a function do not match its expected parameter types or count.');
  }

  return [...new Set(hints)].slice(0, 3);
}

export function hasMainFunction(code) {
  return /\b(?:int|auto)\s+main\s*\(/.test(code);
}

export function wrapSnippet(code) {
  const indented = code
    .trimEnd()
    .split('\n')
    .map((line) => (line.trim() ? `    ${line}` : ''))
    .join('\n');

  return `#include <iostream>
#include <string>
#include <vector>
#include <algorithm>
#include <cmath>
#include <iomanip>
using namespace std;

int main() {
${indented}
    return 0;
}
`;
}

export async function runCpp({ code, stdin = '', standard = 'c++20', autoWrap = false }) {
  if (typeof code !== 'string' || code.trim().length === 0) {
    return {
      status: 'empty',
      stdout: '',
      stderr: 'Nothing to run. Write some C++ code in this cell first.',
      compileError: false,
      diagnostics: [],
      hints: [],
      compileMs: 0,
      runMs: 0,
      exitCode: null,
      truncated: false,
    };
  }

  if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
    return {
      status: 'error',
      stdout: '',
      stderr: `Code exceeds the maximum allowed size (${MAX_CODE_BYTES / 1024} KB).`,
      compileError: true,
      diagnostics: [],
      hints: [],
      compileMs: 0,
      runMs: 0,
      exitCode: null,
      truncated: false,
    };
  }

  if (Buffer.byteLength(stdin, 'utf8') > MAX_STDIN_BYTES) {
    return {
      status: 'error',
      stdout: '',
      stderr: `Input (stdin) exceeds the maximum allowed size (${MAX_STDIN_BYTES / 1024} KB).`,
      compileError: false,
      diagnostics: [],
      hints: [],
      compileMs: 0,
      runMs: 0,
      exitCode: null,
      truncated: false,
    };
  }

  const { standard: resolvedStd, fallbackFrom } = resolveStandard(standard);
  const wasWrapped = Boolean(autoWrap && !hasMainFunction(code));
  const sourceCode = wasWrapped ? wrapSnippet(code) : code;

  await acquireSlot();
  let tmpDir;
  try {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'codelab-'));
    const srcFile = path.join(tmpDir, 'main.cpp');
    const outFile = path.join(tmpDir, process.platform === 'win32' ? 'program.exe' : 'program');
    await fs.writeFile(srcFile, sourceCode, 'utf8');

    const compileArgs = [
      ...(resolvedStd ? [`-std=${resolvedStd}`] : []),
      '-O2',
      '-Wall',
      '-Wextra',
      '-fdiagnostics-color=never',
      srcFile,
      '-o',
      outFile,
    ];

    const compileResult = await runProcess('g++', compileArgs, {
      cwd: tmpDir,
      timeoutMs: COMPILE_TIMEOUT_MS,
    });

    if (compileResult.spawnError) {
      return {
        status: 'error',
        stdout: '',
        stderr: `Could not start g++ compiler: ${compileResult.spawnError}`,
        compileError: true,
        diagnostics: [],
        hints: ['Make sure g++ is installed on the machine running codeLab.'],
        compileMs: compileResult.elapsedMs,
        runMs: 0,
        exitCode: null,
        truncated: false,
        wasWrapped,
      };
    }

    if (compileResult.timedOut) {
      return {
        status: 'timeout',
        stdout: '',
        stderr: `Compilation timed out after ${COMPILE_TIMEOUT_MS / 1000}s.`,
        compileError: true,
        diagnostics: [],
        hints: ['Your code took too long to compile. Simplify templates or large static arrays.'],
        compileMs: compileResult.elapsedMs,
        runMs: 0,
        exitCode: null,
        truncated: false,
        wasWrapped,
      };
    }

    const diagnostics = parseDiagnostics(compileResult.stderr, srcFile).map((d) =>
      wasWrapped ? { ...d, line: Math.max(1, d.line - 9) } : d
    );
    const cleanedWarnings = cleanCompilerOutput(compileResult.stderr, srcFile);

    if (compileResult.exitCode !== 0) {
      return {
        status: 'compile_error',
        stdout: '',
        stderr: cleanedWarnings || 'Compilation failed.',
        compileError: true,
        diagnostics,
        hints: buildBeginnerHints(compileResult.stderr, sourceCode),
        compileMs: compileResult.elapsedMs,
        runMs: 0,
        exitCode: compileResult.exitCode,
        truncated: compileResult.truncated,
        wasWrapped,
      };
    }

    // Execute compiled binary safely with timeout
    const execResult = await runProcess(outFile, [], {
      cwd: tmpDir,
      stdin,
      timeoutMs: RUN_TIMEOUT_MS,
    });

    if (execResult.timedOut) {
      return {
        status: 'timeout',
        stdout: execResult.stdout,
        stderr: `Execution timed out after ${RUN_TIMEOUT_MS / 1000}s (stopped automatically).`,
        compileError: false,
        diagnostics,
        warnings: cleanedWarnings,
        hints: ['Check for an infinite loop (while/for) or waiting for more cin input than provided in the Input box.'],
        compileMs: compileResult.elapsedMs,
        runMs: execResult.elapsedMs,
        exitCode: null,
        truncated: execResult.truncated,
        wasWrapped,
      };
    }

    const runtimeFailed = execResult.exitCode !== 0 || execResult.signal;
    const signalHint =
      execResult.signal === 'SIGSEGV'
        ? ['Segmentation fault: your code tried to access invalid memory (e.g., out-of-bounds array index or null pointer).']
        : execResult.signal === 'SIGFPE'
        ? ['Floating-point exception: check for division by zero or modulo by zero.']
        : execResult.signal === 'SIGABRT'
        ? ['Program aborted: often caused by an unhandled exception or out-of-bounds vector::at().']
        : [];

    return {
      status: runtimeFailed ? 'runtime_error' : 'ok',
      stdout: execResult.stdout,
      stderr: execResult.stderr,
      warnings: cleanedWarnings,
      compileError: false,
      diagnostics,
      hints: signalHint,
      compileMs: compileResult.elapsedMs,
      runMs: execResult.elapsedMs,
      exitCode: execResult.exitCode,
      signal: execResult.signal,
      truncated: execResult.truncated,
      wasWrapped,
      usedStandard: resolvedStd,
      fallbackFrom,
    };
  } finally {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
    releaseSlot();
  }
}

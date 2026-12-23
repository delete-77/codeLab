import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'notebooks.json');

function makeId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function getStarterNotebooks() {
  const now = new Date().toISOString();
  return [
    {
      id: 'nb_welcome',
      title: '01 · Welcome to C++',
      standard: 'c++20',
      updatedAt: now,
      createdAt: now,
      cells: [
        {
          id: 'c_intro_note',
          type: 'note',
          content: `# Welcome to codeLab
Each **code cell** below is an independent C++ program. Click **Run** (or press \`Shift + Enter\`) to compile and execute it immediately — no terminal commands needed!

> Your notebooks are auto-saved right inside codeLab. You can also export any notebook as \`.codelab.json\` or download a cell as a \`.cpp\` file.`,
        },
        {
          id: 'c_hello',
          type: 'code',
          title: 'Hello World',
          stdin: '',
          autoWrap: false,
          code: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello from codeLab!" << endl;
    cout << "You just compiled and ran C++20 with one click." << endl;
    return 0;
}`,
          output: null,
        },
        {
          id: 'c_vars_note',
          type: 'note',
          content: `## Variables & Arithmetic
Try changing the values of \`a\` and \`b\`, or add your own calculation and press \`Shift + Enter\`.`,
        },
        {
          id: 'c_vars',
          type: 'code',
          title: 'Variables & Math',
          stdin: '',
          autoWrap: false,
          code: `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name = "Learner";
    int a = 12;
    int b = 5;

    cout << "Hi, " << name << "!" << endl;
    cout << a << " + " << b << " = " << (a + b) << endl;
    cout << a << " * " << b << " = " << (a * b) << endl;
    cout << a << " / " << b << " (integer) = " << (a / b) << endl;
    cout << a << " % " << b << " (remainder) = " << (a % b) << endl;
    return 0;
}`,
          output: null,
        },
        {
          id: 'c_cin_note',
          type: 'note',
          content: `## Reading Input (\`cin\`)
Click **Input** inside the cell below to see the values sent to \`cin\`. Edit them and run again!`,
        },
        {
          id: 'c_cin',
          type: 'code',
          title: 'User Input with cin',
          stdin: 'Aarav\n21',
          autoWrap: false,
          code: `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name;
    int age;

    getline(cin, name);
    cin >> age;

    cout << "Nice to meet you, " << name << "!" << endl;
    cout << "Next year you will be " << (age + 1) << " years old." << endl;
    return 0;
}`,
          output: null,
        },
      ],
    },
    {
      id: 'nb_loops',
      title: '02 · Conditions & Loops',
      standard: 'c++20',
      updatedAt: now,
      createdAt: now,
      cells: [
        {
          id: 'l_note_1',
          type: 'note',
          content: `# Conditions & Loops
Learn how C++ makes decisions with \`if / else\` and repeats work with \`for\` and \`while\`.`,
        },
        {
          id: 'l_if',
          type: 'code',
          title: 'If / Else Grade Checker',
          stdin: '84',
          autoWrap: false,
          code: `#include <iostream>
using namespace std;

int main() {
    int score;
    if (!(cin >> score)) {
        cout << "Enter a number in the Input box!" << endl;
        return 0;
    }

    if (score >= 90) {
        cout << "Grade: A" << endl;
    } else if (score >= 80) {
        cout << "Grade: B" << endl;
    } else if (score >= 70) {
        cout << "Grade: C" << endl;
    } else {
        cout << "Grade: Keep practicing!" << endl;
    }
    return 0;
}`,
          output: null,
        },
        {
          id: 'l_for',
          type: 'code',
          title: 'For Loop Pattern',
          stdin: '',
          autoWrap: false,
          code: `#include <iostream>
using namespace std;

int main() {
    int rows = 5;
    for (int i = 1; i <= rows; ++i) {
        for (int j = 1; j <= i; ++j) {
            cout << "* ";
        }
        cout << endl;
    }
    return 0;
}`,
          output: null,
        },
      ],
    },
    {
      id: 'nb_vectors',
      title: '03 · Functions & Vectors',
      standard: 'c++20',
      updatedAt: now,
      createdAt: now,
      cells: [
        {
          id: 'v_note_1',
          type: 'note',
          content: `# Functions & \`std::vector\`
Break your code into reusable functions and store dynamic lists with \`std::vector\`.`,
        },
        {
          id: 'v_func',
          type: 'code',
          title: 'Sorting & Averaging a Vector',
          stdin: '',
          autoWrap: false,
          code: `#include <iostream>
#include <vector>
#include <algorithm>
#include <iomanip>
using namespace std;

double average(const vector<int>& nums) {
    int sum = 0;
    for (int n : nums) sum += n;
    return nums.empty() ? 0.0 : static_cast<double>(sum) / nums.size();
}

int main() {
    vector<int> scores = {78, 95, 62, 88, 91};
    sort(scores.begin(), scores.end());

    cout << "Sorted scores: ";
    for (int s : scores) cout << s << " ";
    cout << endl;

    cout << fixed << setprecision(2);
    cout << "Average score: " << average(scores) << endl;
    return 0;
}`,
          output: null,
        },
      ],
    },
    {
      id: 'nb_scratchpad',
      title: '04 · Scratchpad',
      standard: 'c++20',
      updatedAt: now,
      createdAt: now,
      cells: [
        {
          id: 's_code_1',
          type: 'code',
          title: 'Cell 1',
          stdin: '',
          autoWrap: false,
          code: `#include <iostream>
using namespace std;

int main() {
    // Write your C++ experiment here!
    cout << "Ready to code." << endl;
    return 0;
}`,
          output: null,
        },
      ],
    },
  ];
}

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE);
  } catch {
    const initial = getStarterNotebooks();
    await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

async function readAll() {
  await ensureStore();
  const raw = await fs.readFile(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

async function writeAll(notebooks) {
  await ensureStore();
  const tempFile = `${DB_FILE}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(notebooks, null, 2), 'utf8');
  await fs.rename(tempFile, DB_FILE);
}

export async function listNotebooks() {
  const notebooks = await readAll();
  return notebooks
    .map((nb) => ({
      id: nb.id,
      title: nb.title,
      standard: nb.standard || 'c++20',
      cellCount: Array.isArray(nb.cells) ? nb.cells.length : 0,
      updatedAt: nb.updatedAt,
      createdAt: nb.createdAt,
    }))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export async function getNotebook(id) {
  const notebooks = await readAll();
  return notebooks.find((nb) => nb.id === id) || null;
}

export async function createNotebook(payload = {}) {
  const notebooks = await readAll();
  const now = new Date().toISOString();
  const notebook = {
    id: payload.id || makeId('nb'),
    title: (payload.title || 'Untitled Notebook').trim(),
    standard: payload.standard || 'c++20',
    createdAt: now,
    updatedAt: now,
    cells:
      Array.isArray(payload.cells) && payload.cells.length > 0
        ? payload.cells
        : [
            {
              id: makeId('cell'),
              type: 'code',
              title: 'Cell 1',
              stdin: '',
              autoWrap: false,
              code: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, C++!" << endl;
    return 0;
}`,
              output: null,
            },
          ],
  };

  // Avoid duplicate ID if importing
  if (notebooks.some((n) => n.id === notebook.id)) {
    notebook.id = makeId('nb');
  }

  notebooks.unshift(notebook);
  await writeAll(notebooks);
  return notebook;
}

export async function saveNotebook(id, payload = {}) {
  const notebooks = await readAll();
  const idx = notebooks.findIndex((nb) => nb.id === id);
  const now = new Date().toISOString();

  if (idx === -1) {
    const created = {
      id,
      title: (payload.title || 'Untitled Notebook').trim(),
      standard: payload.standard || 'c++20',
      cells: Array.isArray(payload.cells) ? payload.cells : [],
      createdAt: now,
      updatedAt: now,
    };
    notebooks.unshift(created);
    await writeAll(notebooks);
    return created;
  }

  const updated = {
    ...notebooks[idx],
    title: payload.title !== undefined ? String(payload.title).trim() || 'Untitled Notebook' : notebooks[idx].title,
    standard: payload.standard || notebooks[idx].standard || 'c++20',
    cells: Array.isArray(payload.cells) ? payload.cells : notebooks[idx].cells,
    updatedAt: now,
  };
  notebooks[idx] = updated;
  await writeAll(notebooks);
  return updated;
}

export async function deleteNotebook(id) {
  const notebooks = await readAll();
  const next = notebooks.filter((nb) => nb.id !== id);
  if (next.length === notebooks.length) return false;
  await writeAll(next);
  return true;
}

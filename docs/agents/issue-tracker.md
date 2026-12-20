# Issue tracker: Todoist

Work for this repo is tracked in the Todoist project **DBO** (project id `6jCq67RPWjWX8fxH`, https://app.todoist.com/app/project/dbo-6jCq67RPWjWX8fxH). Agents reach it through the Todoist MCP server (`mcp__todoist__*` tools). GitHub Issues are not used.

## Conventions

- One task = one change = one branch = one pull request to `Enginev3`.
- Task titles start with the user's number in brackets, e.g. `[15a] Utworzyć sklep…`. Keep that prefix; reference it in the branch name, commit message and PR title.
- Long specs live in the task description; read it in full with `fetch-object` (find-tasks only returns a preview).
- Triage state is a Todoist label on the task (see `triage-labels.md`).
- Tasks whose description says "Przed wdrożeniem przedstawić cały projekt do akceptacji" need a design reviewed by the user before any code.

## When a skill says "publish to the issue tracker"

Create a task in project `6jCq67RPWjWX8fxH` with `add-tasks`. For a split feature, add the parts as subtasks (`parentId`) of the original task, keeping its number with a letter suffix (`[20a]`, `[20b]`…). Label new tasks `needs-triage` unless the user said they are ready.

## When a skill says "fetch the relevant ticket"

Use `fetch-object` on the task id, or `find-tasks` with `projectId: "6jCq67RPWjWX8fxH"` and `searchText` set to the bracketed number.

## Sections (board flow)

| Section | Id | Meaning |
| --- | --- | --- |
| Do zrobienia | `6jCrjvJ4rV56HHvH` | Described, ready to implement |
| Do akceptacji | `6jCrjvJCrfggM63H` | Design or analysis goes to the user first; no code until approved |
| W toku | `6jCrjvJq7hq8v7pq` | An agent session is working on it |
| Review / PR | `6jCrjvM2whcX3PWq` | PR open, waiting for the independent review |
| Zaakceptowane PR | `6jCw9w7G6crq2XxH` | Independent review scored ≥ 8/10, PR merged into `Enginev3` |

Move a task with `update-tasks` (`sectionId`). New tasks go into **Do zrobienia**, never unsectioned.

## Progress and completion

1. When work starts, move the task to **W toku** and add a comment naming the branch.
2. The worker implements, runs the tests and clicks the change through in a real browser (tests alone never count): for a fix, every touched section keeps its main purpose; for a feature, every requirement in the task text is checked. Evidence goes in the PR.
3. When the PR is open, move the task to **Review / PR** and add a comment with the PR link and what was verified.
4. The orchestrator sends the PR to a new, independent review worker that did not write or review it. It returns a score X/10 with findings.
5. Score below 8: the findings go back to the original worker; after the fixes, a fresh independent review runs again.
6. Score 8/10 or more: the orchestrator merges the PR into `Enginev3` (never `main`/`master`/`develop`, never with failing CI), moves the task to **Zaakceptowane PR** and comments with the PR link, the score and the merge commit.
- A design task from **Do akceptacji** goes back as a comment with the proposal; after the user approves, move it to **Do zrobienia**.
- Do not complete the task. The user completes it.
- Questions for the user go as a task comment and the task gets the `needs-info` label.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a parent task; **child tickets** are its subtasks.

- **Map**: a parent task in the DBO project; its description holds Notes / Decisions-so-far / Fog.
- **Child ticket**: a subtask with the question in the description; ticket type (`research`/`prototype`/`grilling`/`task`) is written as the first line `Type: …`.
- **Blocking**: a `Blocked by: <task ids>` line in the description. Unblocked when every listed task is completed.
- **Frontier**: open, unblocked subtasks without a `Claimed` comment; lowest number first.
- **Claim**: add a comment `Claimed` before any work.
- **Resolve**: add the answer as a comment, complete the subtask, then append a one-line pointer to the map task's Decisions-so-far.

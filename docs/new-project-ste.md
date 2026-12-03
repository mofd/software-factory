# Make a new project and give tasks to the factory

This procedure is for this fork (`mofd/software-factory`, branch `with-multi-model`) with the workflow **`pocock`**.
The German version is in [neues-projekt.md](neues-projekt.md).

This text follows the rules of ASD-STE100 (Simplified Technical English). An STE checker did not examine it.
Commands, file names, labels and product names are technical names. They stay as they are.

**Division of work:**

- **Mac:** You make projects on the Mac. You clarify features with Claude Code. Claude Code makes GitHub issues from them.
- **Factory computer:** The factory takes each issue with the label `factory`. It examines the issue and divides it into tickets. Then it writes the code, does the acceptance test and opens a pull request.
- **You:** You examine the pull request and merge it. The factory does not merge.

In the commands, `NAME` is the name of your new project. Replace `NAME` each time.

---

## Part A: Prepare the Mac (one time)

### A1. Examine the conditions

1. Examine the GitHub login:
   ```bash
   gh auth status
   ```
   The result must show `Logged in to github.com account mofd`.
2. Make sure that you can connect to the factory computer:
   ```bash
   ssh factory 'systemctl is-active software-factory'
   ```
   The result must show `active`.
3. Start Docker Desktop. You must have it for step A3.
4. Use the Claude desktop app (tab "Code") or the Claude Code CLI.

### A2. Install the factory skills

The factory skills supply the command `/init`. They are in the local copy of the factory.

```bash
cd ~/Documents/dev/poc/software-factory && ./scripts/install-local-skills.sh
```

The script makes links in `~/.claude/skills`.

> **CAUTION:** Do not move the folder `software-factory` after this step. If you move it, Claude Code cannot find the skills.

### A3. Install the skills of Matt Pocock

Use the same version as the factory. Copy the skills from the job image:

```bash
mkdir -p ~/.claude/skills && docker run --rm --entrypoint tar software-factory-job:pocock-test -C /home/pwuser/.claude/skills -cf - . | tar -C ~/.claude/skills -xf -
```

Examine the result:

```bash
ls ~/.claude/skills | grep -E '^(setup-matt-pocock-skills|grill-with-docs|to-spec)$'
```

The result must show three lines.

If the Mac does not have the image `software-factory-job:pocock-test`, make it first. Do this command in the folder of the factory:

```bash
docker build -t software-factory-job:pocock-test -f image/Dockerfile .
```

> **NOTE:** With the Claude Code CLI, you can also use `claude plugin install mattpocock-skills@claude-plugins-official`. Use only one of the two methods. If you use the two methods, each skill is there two times.

Then start the Claude Code session again. The session then finds the skills.

---

## Part B: Make a new project (one time for each project)

### B1. Make the repository from the template

1. Go to the folder for your projects:
   ```bash
   cd ~/Documents/dev
   ```
2. Make a private repository from the template:
   ```bash
   gh repo create mofd/NAME --private --template AlexPEClub/factory-template
   ```
3. Wait approximately 10 seconds. GitHub copies the template in the background.
4. Clone the repository and go into its folder:
   ```bash
   gh repo clone mofd/NAME && cd NAME
   ```
5. Make sure that the template files are there:
   ```bash
   ls docs .factory
   ```
   The result must show `briefing.md`, `stack.md` and `setup.json`. If the folder is empty, wait a short time. Then do `git pull`.

> **NOTE:** If you have your own template, use it in step 2. Replace `AlexPEClub/factory-template` with the name of your template. To make a template, read section 2.1 in [anleitungen.md](anleitungen.md#21-eigenes-template-anlegen) (German).

> **NOTE:** The script `scripts/new-project.sh` does steps B1 and B2 together. On this factory computer, the script does not work. The reason is that `sudo` asks for a password. Do steps B1 and B2 instead.

### B2. Connect the project to the factory

```bash
ssh -t factory "sudo bash -c 'cd /opt/software-factory && ./scripts/add-repo.sh mofd/NAME'"
```

1. Type the `sudo` password of the factory computer.
2. Examine the output. The output must show these items:
   - The status labels from `factory` to `factory:failed`, each with a check mark.
   - `In /etc/software-factory/config.json eingetragen.`
   - `Mit Board mofd/… verknüpft.`

You do not have to start the factory again. All projects use the same board "Software Factory".

### B2a. Give the repository to the job token

The agents push with the fine-grained token `factory-jobs` (`FACTORY_JOB_GH_TOKEN`). The token can only get access to the repositories that you select.

1. Open https://github.com/settings/personal-access-tokens.
2. Click `factory-jobs`.
3. Click **Edit**.
4. In **Repository access**, add the repository `mofd/NAME`.
5. Click **Update**.

The value of the token does not change. You do not have to change the factory computer.

> **CAUTION:** Do not give the repository `software-factory` to the job token. The token must not have access to the factory.

Optional: Examine the log:

```bash
ssh factory 'journalctl -u software-factory -n 20 --no-pager -o cat | grep token:warning'
```

If the command shows no text, the token is correct. If the command shows `darf in mofd/NAME nicht schreiben`, do steps 2 to 5 again. If `secrets.env` does not have the line `FACTORY_JOB_GH_TOKEN`, you do not have to do this step. For more data, refer to the README, section "Eigene GitHub-Tokens für die Container".

### B3. Write the briefing

Open `docs/briefing.md`. Write some sentences about these items:

- What the project must do.
- Who will use it.
- What is important.

### B4. Set up the project with `/init`

1. Open the project folder in Claude Code.
2. Type `/init`.
3. Answer the questions. Claude asks one question at a time. Claude also recommends an answer.
4. At the end, the project has these files:
   - `docs/PRD.md`: the product description.
   - `docs/stack.md`: the technology and its rules.
   - `docs/design-system.md`: the design.
   - `features/INDEX.md`: the list of features.
   - `.factory/setup.json`: the commands for installation, start, preview and checks.
5. Examine `.factory/setup.json`. Make sure of these three items:
   - **`checks`** has one command or more. Without checks, the factory does not accept a result.
   - **`preview`** has a command if the project does not have `npm run build` and `npm run start`. Without it, the preview stops again and again.
   - **`install`** does not make new files that Git does not track. Commit a lock file (for example `package-lock.json`). If you do not commit it, `factory-verify` stops.
6. If the project must have a runtime that the job image does not have (for example Java), `/init` makes `.factory/Dockerfile`. Examine this file.

### B5. Set up the skills of Matt Pocock in the project

1. In Claude Code, type `/setup-matt-pocock-skills`.
2. Give these answers:

   | Question | Answer |
   |---|---|
   | Issue tracker | **GitHub** |
   | Triage labels | Keep the default labels. For `ready-for-agent`, write the name **`factory`**. |
   | Domain docs | **Single-context** |

3. Examine the result:
   - The files `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md` and `docs/agents/domain.md` are there.
   - `CLAUDE.md` has the section `## Agent skills`.
   - In `docs/agents/triage-labels.md`, the line `ready-for-agent` shows the label `factory`.

> **NOTE:** The label `factory` is important. With this label, `/to-spec` applies the label automatically. The factory takes only issues with this label.

### B6. Optional: Coding standards

Make the file `CODING_STANDARDS.md` in the project. The factory uses it for the code review (`/code-review`). After each `/retro`, you can add new rules.

### B7. Commit and push

```bash
git add -A && git commit -m "Set up project" && git push
```

The project is ready.

---

## Part C: Give tasks (issues) to the factory

### C1. Clarify a feature with `/grill-with-docs`

1. Open the project folder in Claude Code.
2. Type `/grill-with-docs`. Then write one or two sentences about the feature. Also write why you want the feature.
   Example: `/grill-with-docs I want to export my entries as CSV because I want to analyze them in Excel.`
3. Answer the questions until all items are clear.
4. Claude can make `GLOSSARY.md` and decisions in `docs/adr/`. Commit and push these files:
   ```bash
   git add -A && git commit -m "Glossary and decisions" && git push
   ```

### C2. Make the specification as an issue with `/to-spec`

1. In the same session, type `/to-spec`.

   > **CAUTION:** Do not type `/clear` before `/to-spec`. Claude makes the specification from the conversation.

2. Claude makes a GitHub issue with these sections: Problem Statement, Solution, User Stories, Implementation Decisions, Testing Decisions and Out of Scope. The issue has the label `factory`.
3. Examine the issue:
   ```bash
   gh issue list -R mofd/NAME --label factory
   ```

> **NOTE:** The specification is the contract. The factory makes only what the issue tells. The factory does not change the text of the issue. If you want a change, make it before the factory examines the issue.

### C3. Report a bug (without a specification)

A bug does not need a specification. Make the issue directly:

```bash
gh issue create -R mofd/NAME --label factory --title "Bug: SHORT DESCRIPTION" --body "What occurs: …
What must occur: …
Steps to see the bug: 1. … 2. …"
```

### C4. Make sure that the factory takes the issue

In one minute, the issue must have the label `factory:new`. On the board, the issue is in the column "Neu".

```bash
gh issue view NUMBER -R mofd/NAME --json labels --jq '[.labels[].name]|join(", ")'
```

If nothing occurs after two minutes, refer to Part D.

### C5. Monitor the procedure

| Status (label) | What occurs | What you do |
|---|---|---|
| `factory:new` / `checking` | The factory examines the specification (model from `models.check`). It writes test scenarios. | Nothing. |
| `factory:question` | An item is not clear. | Write an answer in the issue. |
| `factory:rejected` | The factory cannot make it as specified. | Change the issue. Then write a comment in the issue. |
| `factory:approved` | The issue waits for a free position. | Nothing. |
| `factory:working` | `/to-tickets` makes sub-issues. Then `/implement-spec` writes the code and opens a pull request. | Nothing. |
| `factory:accepting` | An independent agent tests in the browser. If it finds errors, the issue goes back. This occurs a maximum of two times. | Nothing. |
| `factory:review` | The pull request is ready. | Examine it. Then merge it, or write the changes in the issue. |
| `factory:done` | The pull request is merged. | Nothing. |
| `factory:failed` | A technical problem stopped the factory. | Write a comment in the issue. Then the factory tries again. |

> **NOTE:** The tickets (sub-issues) do not have the label `factory`. The factory makes them together with their specification. The merge closes them.

The dashboard shows the status of all projects: `http://192.168.178.167:4000`. You can open it only in the home network. Use the same login as for the preview (refer to C6). The dashboard shows the phases that run now, all open tasks, the last runs and the numbers from `factory-stats`.

### C6. Examine and merge the pull request

1. Open the link in the comment "Abnahme bestanden, bereit zum Review".
2. Read the text of the pull request and the acceptance report. Read the section "Merge Danger" carefully.
3. Look at the preview: `http://192.168.178.167:4001`. You can open it only in the home network. The user name is `factory`. Use this command to show the password:
   ```bash
   ssh -t factory "sudo jq -r .preview.password /etc/software-factory/config.json"
   ```
4. If an item is not correct, write it as a comment in the **issue**. The factory then continues in the same pull request.
5. If all items are correct, merge the pull request. The factory then sets the issue to `factory:done`.
6. Optional: In Claude Code, type `/retro`. Add the results to `CODING_STANDARDS.md`.

---

## Part D: Troubleshooting

| Problem | Check and repair |
|---|---|
| The issue does not get `factory:new`. | Make sure that the issue has the label `factory`. Make sure that you did step B2. If the agents cannot push, make sure that you did step B2a. Look at the log: `ssh factory 'journalctl -u software-factory -n 30 --no-pager -o cat'` |
| The log shows `tick:error` with "Modellname". | `/etc/software-factory/config.json` has a model name that is not correct. Use `sonnet`, `opus`, `haiku`, `opusplan`, `default` or `claude-…`. |
| The log shows `issues:fallback`. | The GitHub API had a short problem. The factory used the search and continued. If this occurs again and again, look at githubstatus.com. |
| The preview stops again and again (`preview:stopped … abgestürzt`). | `.factory/setup.json` does not have `preview`. Or the command does not start on `$PORT` and `0.0.0.0`. |
| The build stops at `factory-verify`. | Make sure that `install` does not make files that Git does not track (for example a lock file). Commit these files. |
| The pull request is not in the list on github.com. | During GitHub problems, the search is late. The direct link in the issue works. |

You set the workflow (`pocock` or `starter-kit`) for the full factory, not for each project. Refer to [pocock-workflow.md](pocock-workflow.md).

---

## Part E: Stop the factory computer safely

```bash
ssh -t factory "sudo factory-shutdown"
```

1. Type the `sudo` password.
2. The factory does not start new phases. The phases that run now (examination, build, acceptance) continue until they are complete. The factory records their results. Then the runner stops and the computer shuts down. This takes a maximum of `jobTimeoutMinutes` plus 15 minutes.
3. You can close the terminal immediately. The computer continues to wait.

| Command | Result |
|---|---|
| `ssh -t factory "sudo factory-shutdown --status"` | Shows the jobs that the script waits for. |
| `ssh -t factory "sudo factory-shutdown --cancel"` | Stops the procedure. The factory continues its usual work. |
| `ssh -t factory "sudo factory-shutdown --no-poweroff"` | Stops only the runner. The computer stays on (for maintenance). |

When you start the computer again, the factory starts automatically. It continues each issue at its current status, for example `factory:approved` or `factory:accepting`.

> **NOTE:** If the command `factory-shutdown` is not available, the factory computer has an old version. Then do this command: `ssh -t factory "sudo bash -c 'cd /opt/software-factory && git pull --ff-only && ./setup.sh'"`

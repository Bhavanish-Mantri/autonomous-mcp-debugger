# Autonomous Log Monitor, AI Debugger, and GitHub PR Automation using MCP

An autonomous agentic DevOps pipeline that continuously monitors application logs, detects runtime crashes, uses Model Context Protocol (MCP) tools to read source code, generates a precise fix (via OpenAI GPT-4 or local deterministic heuristics), verifies the fix against unit tests, commits changes, and opens a GitHub Pull Request—all without human intervention.

---

## 🏗️ System Architecture

The workflow is orchestrated via a decoupled, tool-driven loop using the Model Context Protocol (MCP):

```mermaid
graph TD
    A[Express Application] -->|Logs Errors & Stack Traces| B(logs/app.log)
    C[node-cron Scheduler Daemon] -->|Scans every 1 min| B
    C -->|New Error Detected| D[AI Debugging Agent]
    D -->|Spawns Client| E[MCP Server - stdio]
    E -->|Provides Tool Schema| D
    
    subgraph MCP Server Tools
        T1[get_logs]
        T2[read_file]
        T3[write_file]
        T4[list_project_files]
        T5[create_branch]
        T6[commit_changes]
        T7[create_pull_request]
        T8[run_tests]
    end

    D -->|1. get_logs| T1
    D -->|2. read_file| T2
    D -->|3. Analyze & Fix| AI[OpenAI / Fallback Engine]
    D -->|4. write_file| T3
    D -->|5. run_tests| T8
    T8 -->|Runs npm test| JT[Jest Test Suite]
    
    JT -->|Tests Pass| D
    D -->|6. create_branch| T5
    D -->|7. commit_changes| T6
    D -->|8. create_pull_request| T7
    T7 -->|Octokit REST API| GH[GitHub Pull Request]
```

---

## 🛠️ MCP Tools Specifications

The Model Context Protocol (MCP) server (`mcp-server/server.js`) exposes the following schema-validated JSON-RPC tools to the AI agent:

| Tool Name | Purpose | Expected Arguments | Output Format |
| :--- | :--- | :--- | :--- |
| `get_logs` | Retrieve application crash logs. | `{ limit: number }` | `{ logs: [ { timestamp, errorType, errorMessage, stackTrace, sourceFile, lineNumber, columnNumber } ] }` |
| `read_file` | Securely reads files within the workspace. | `{ path: string }` | `{ content: string }` |
| `write_file` | Updates file content in the workspace. | `{ path: string, content: string }` | `{ success: boolean }` |
| `list_project_files` | Provides directory layout structure. | `{}` | `{ files: [ string ] }` |
| `create_branch` | Creates and checks out a new Git branch. | `{ branch_name: string }` | `{ success: boolean, branch: string }` |
| `commit_changes` | Staged and commits all workspace updates. | `{ message: string }` | `{ success: boolean, committed: boolean, commitHash: string }` |
| `create_pull_request` | Opens a Pull Request on GitHub. | `{ title: string, description: string }` | `{ success: boolean, url: string, number: number }` |
| `run_tests` | Runs unit tests to validate fixes. | `{ command: string }` | `{ passed: boolean, output: string }` |

---

## 📁 Project Structure

```
project-root/
├── logs/
│   ├── app.log                  # Write-ahead application error logs
│   └── processed_errors.json    # Local state registry for processed errors
│
├── src/
│   ├── scheduler/
│   │   └── index.js             # node-cron scheduler daemon
│   ├── parser/
│   │   └── logParser.js         # Stack trace and case-insensitive file locator
│   ├── ai/
│   │   └── agent.js             # Autonomous client coordinating the MCP tools loop
│   ├── git/
│   │   └── gitOps.js            # simple-git repository coordinator
│   └── github/
│       └── githubOps.js         # Octokit GitHub PR coordinator
│
├── mcp-server/
│   ├── tools/
│   │   └── projectTools.js      # Business logic implementation for MCP tools
│   └── server.js                # Official @modelcontextprotocol/sdk server
│
├── sample-app/
│   └── app.js                   # Express application containing sample bugs
│
├── tests/
│   └── app.test.js              # Jest integration testing verification suite
│
├── .env                         # Active configuration variables
├── .env.template                # Configuration templates
├── .gitignore                   # Ignored files (secrets, node_modules, log files)
├── package.json                 # ES Modules dependencies and script targets
└── README.md                    # System documentation
```

---

## ⚙️ Setup and Installation

### 1. Prerequisite
* **Node.js** (v18.0.0 or higher is required, v24.x recommended)
* **Git** installed on your system.

### 2. Install Dependencies
Clone the repository, navigate into the project root and run:
```bash
npm install
```

### 3. Environment Setup
Copy the template `.env.template` file to `.env`:
```bash
cp .env.template .env
```
Fill out the keys as follows:
* **`OPENAI_API_KEY`**: (Optional) Add your key to use GPT-4. If left blank, the system automatically uses the robust, local deterministic AI fallback engine for demonstration.
* **`GITHUB_TOKEN`**: (Optional) Add a Personal Access Token with repo scopes. If left blank, the system automatically runs in a local PR simulation mode, logging the PR description and payload.
* **`GITHUB_REPO`**: GitHub repository string (e.g. `your-username/your-repo`).
* **`GIT_REPO_PATH`**: Absolute path to this local repository directory (e.g. `D:\DSA\MCP`).

---

## 🚀 Execution & Walkthrough

Follow these steps to demonstrate the system end-to-end:

### Step 1: Initialize the Local Git Repository
Ensure you have initialized your git repository so the agent has a base commit to branch off of:
```bash
git init
git add .
git commit -m "Initial commit"
```

### Step 2: Trigger Intentional Bugs (Generate Logs)
Run the sample-app's CLI commands to write initial errors to `logs/app.log`:
```bash
# Generate a TypeError log (null dereferencing in sample-app/app.js)
node sample-app/app.js --trigger-typeerror

# Generate a ReferenceError log (undefined variable reference in sample-app/app.js)
node sample-app/app.js --trigger-referenceerror
```

### Step 3: Run the Test Suite (Fail State)
Verify that the test suite detects the bugs and fails:
```bash
npm test
```
*(You will see 1 test pass, and 2 tests fail, outputting status code 500.)*

### Step 4: Run the Autonomous Scheduler Daemon
Launch the autonomous debugger scheduler:
```bash
npm start
```

### 🔍 Execution Details
The scheduler daemon immediately performs an initial check:
1. **Detects the Unprocessed Errors** in `logs/app.log`.
2. **Spawns the MCP Server** client-server connection over `stdio`.
3. **Reads the affected code** in `sample-app/app.js`.
4. **Applies the code fixes** (resolves both bugs).
5. **Executes tests** (`npm test`) through MCP tools.
6. **Detects successful verification** (all Jest tests pass!).
7. **Switches Git Branches** to `fix/referenceerror-<date>`.
8. **Commits the code** with message `AutoFix: Resolve ReferenceError`.
9. **Opens the Pull Request** on GitHub (or logs a simulated PR if no keys are defined).
10. **Logs the success state** to `logs/processed_errors.json` to avoid duplicate processing.

---

## 🔒 Security Best Practices
* Sensitive configuration files (`.env`) and metadata folders (`.git`, `node_modules`) are explicitly excluded from read/write tool access to prevent directory traversal or credentials exposure.
* All git operations are configured locally so they do not conflict with your global environment.

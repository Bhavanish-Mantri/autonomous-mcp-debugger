import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { parseLogs } from '../../src/parser/logParser.js';
import * as gitOps from '../../src/git/gitOps.js';
import * as githubOps from '../../src/github/githubOps.js';

const workspaceRoot = process.env.GIT_REPO_PATH || process.cwd();
const logFilePath = process.env.LOG_FILE_PATH || path.join(workspaceRoot, 'logs', 'app.log');

/**
 * Returns the latest parsed error logs.
 * @param {number} limit - Maximum number of errors to return.
 */
export function getLogs(limit = 50) {
  try {
    const errors = parseLogs(logFilePath, workspaceRoot);
    // Return the latest errors (at the end of the log)
    const sliced = errors.slice(-limit);
    return { logs: sliced };
  } catch (err) {
    console.error('Error in getLogs tool:', err);
    return { logs: [], error: err.message };
  }
}

/**
 * Verifies if a resolved file path stays inside the workspace root.
 */
function isPathInsideWorkspace(filePath, rootPath) {
  const safePath = path.resolve(rootPath, filePath);
  const resolvedWorkspace = path.resolve(rootPath);
  const relative = path.relative(resolvedWorkspace, safePath);
  return (relative === '') || (relative && !relative.startsWith('..') && !path.isAbsolute(relative));
}

/**
 * Reads the content of a file.
 * @param {string} relativePath - Relative file path from workspace root.
 */
export function readFile(relativePath) {
  try {
    const safePath = path.resolve(workspaceRoot, relativePath);
    if (!isPathInsideWorkspace(safePath, workspaceRoot)) {
      throw new Error('Access denied: path is outside workspace root.');
    }
    
    // Prevent reading sensitive configuration files or node_modules unless required
    if (safePath.includes('node_modules') || safePath.endsWith('.env') || safePath.includes('.git/')) {
      throw new Error('Access denied: system file or configuration file.');
    }
    
    if (!fs.existsSync(safePath)) {
      throw new Error(`File not found: ${relativePath}`);
    }
    
    const content = fs.readFileSync(safePath, 'utf8');
    return { content };
  } catch (err) {
    return { error: err.message };
  }
}

/**
 * Writes content to a file.
 * @param {string} relativePath - Relative file path.
 * @param {string} content - Code/text content.
 */
export function writeFile(relativePath, content) {
  try {
    const safePath = path.resolve(workspaceRoot, relativePath);
    if (!isPathInsideWorkspace(safePath, workspaceRoot)) {
      throw new Error('Access denied: path is outside workspace root.');
    }
    
    if (safePath.includes('node_modules') || safePath.endsWith('.env') || safePath.includes('.git/')) {
      throw new Error('Access denied: cannot write to system or configuration files.');
    }
    
    // Create directory if it doesn't exist
    const dir = path.dirname(safePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    fs.writeFileSync(safePath, content, 'utf8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Lists all project files recursively, excluding node_modules and .git.
 */
export function listProjectFiles() {
  try {
    const filesList = [];
    
    function walk(dir) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        const relPath = path.relative(workspaceRoot, fullPath).replace(/\\/g, '/');
        
        // Exclude directories
        if (file === 'node_modules' || file === '.git' || file === 'coverage') {
          continue;
        }
        
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          walk(fullPath);
        } else {
          // Exclude lock files and environment files to keep context clean
          if (file !== '.env' && file !== 'package-lock.json') {
            filesList.push(relPath);
          }
        }
      }
    }
    
    walk(workspaceRoot);
    return { files: filesList };
  } catch (err) {
    return { error: err.message };
  }
}

/**
 * Creates and switches to a new Git branch.
 * @param {string} branchName - The branch name.
 */
export async function createBranch(branchName) {
  try {
    const result = await gitOps.createBranch(branchName);
    return result;
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Commits changes.
 * @param {string} message - Commit message.
 */
export async function commitChanges(message) {
  try {
    const result = await gitOps.commitChanges(message);
    return result;
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Creates a Pull Request.
 * @param {string} title - PR Title.
 * @param {string} description - PR Description.
 */
export async function createPullRequest(title, description) {
  try {
    const result = await githubOps.createPullRequest({ title, description });
    return result;
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Runs the project test suite.
 * @param {string} command - Command to execute.
 */
export function runTests(command = 'npm test') {
  return new Promise((resolve) => {
    // Strict whitelist validation for security reasons
    const allowedCommands = ['npm test', 'npm run test'];
    const sanitizedCommand = command.trim();
    if (!allowedCommands.includes(sanitizedCommand)) {
      return resolve({ passed: false, error: 'Access denied: Command execution restricted to whitelisted test targets.' });
    }
    
    console.log(`Running test command: "${sanitizedCommand}"`);
    exec(sanitizedCommand, { cwd: workspaceRoot }, (error, stdout, stderr) => {
      const passed = !error;
      resolve({
        passed,
        output: stdout + '\n' + stderr
      });
    });
  });
}

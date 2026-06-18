import { simpleGit } from 'simple-git';
import path from 'path';
import fs from 'fs';

// Initialize simpleGit with current workspace path
const gitRepoPath = process.env.GIT_REPO_PATH || process.cwd();
const git = simpleGit(gitRepoPath);

/**
 * Ensures the repository is initialized and has a local identity config.
 */
export async function ensureGitInit() {
  try {
    const isRepo = await git.checkIsRepo();
    if (!isRepo) {
      console.log('Initializing git repository...');
      await git.init();
    }
    
    // Configure local git user for automated commits if not already set
    // We try to get config, and if not set, set a default
    try {
      await git.addConfig('user.name', 'Auto Fix Agent', false, 'local');
      await git.addConfig('user.email', 'autofix@mcp.local', false, 'local');
    } catch (configErr) {
      console.warn('Could not set local git config:', configErr.message);
    }
    
    return true;
  } catch (err) {
    console.error('Error during git initialization:', err);
    return false;
  }
}

/**
 * Creates and checks out a new branch.
 * @param {string} branchName - Name of the branch to create.
 */
export async function createBranch(branchName) {
  await ensureGitInit();
  try {
    console.log(`Creating and checking out branch: ${branchName}`);
    // Check if branch already exists
    const localBranches = await git.branchLocal();
    if (localBranches.all.includes(branchName)) {
      console.log(`Branch ${branchName} already exists, checking it out.`);
      await git.checkout(branchName);
    } else {
      await git.checkoutLocalBranch(branchName);
    }
    return { success: true, branch: branchName };
  } catch (err) {
    console.error(`Failed to create branch ${branchName}:`, err);
    throw new Error(`Git branch creation failed: ${err.message}`);
  }
}

/**
 * Commits all currently modified/untracked files.
 * @param {string} message - Commit message.
 */
export async function commitChanges(message) {
  await ensureGitInit();
  try {
    console.log(`Staging files and committing with message: "${message}"`);
    // Add all modified and untracked files except node_modules, etc. (handled by .gitignore)
    await git.add('./*');
    
    // Check status first to see if there are any changes to commit
    const status = await git.status();
    if (status.files.length === 0) {
      console.log('No changes detected. Skipping commit.');
      return { success: true, committed: false, message: 'No changes to commit' };
    }
    
    const commitResult = await git.commit(message);
    console.log('Commit successful:', commitResult.commit);
    return { success: true, committed: true, commitHash: commitResult.commit };
  } catch (err) {
    console.error('Git commit failed:', err);
    throw new Error(`Git commit failed: ${err.message}`);
  }
}

/**
 * Gets the current branch name.
 */
export async function getCurrentBranch() {
  await ensureGitInit();
  try {
    const status = await git.status();
    return status.current;
  } catch (err) {
    console.error('Failed to get current branch:', err);
    return 'master';
  }
}

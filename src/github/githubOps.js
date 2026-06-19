import { Octokit } from '@octokit/rest';
import { getCurrentBranch } from '../git/gitOps.js';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Creates a Pull Request on GitHub.
 * @param {Object} prData - The PR details.
 * @param {string} prData.title - Title of the Pull Request.
 * @param {string} prData.description - Body content of the Pull Request.
 * @param {string} [prData.baseBranch] - Target base branch (default: read from env BASE_BRANCH or 'main').
 */
export async function createPullRequest({ title, description, baseBranch }) {
  const token = process.env.GITHUB_TOKEN;
  const repoFullName = process.env.GITHUB_REPO; // e.g. "username/repo"
  const defaultBaseBranch = process.env.BASE_BRANCH || 'main';
  const targetBase = baseBranch || defaultBaseBranch;
  
  const currentBranch = await getCurrentBranch();
  
  // Graceful fallback to simulation if configuration is missing
  if (!token || !repoFullName) {
    const repoName = repoFullName || 'owner/repo';
    const prUrl = `https://github.com/${repoName}/pull/mock-pr-${Date.now()}`;
    console.log('\n==================================================');
    console.log(' [GITHUB PR SIMULATION - CREDENTIALS MISSING]');
    console.log(`  Repository:   ${repoName}`);
    console.log(`  Branch Flow:  ${currentBranch} -> ${targetBase}`);
    console.log(`  PR Title:     ${title}`);
    console.log(`  PR Body:\n${description}`);
    console.log(`  PR Link:      ${prUrl}`);
    console.log('==================================================\n');
    
    return {
      success: true,
      simulated: true,
      url: prUrl,
      number: Math.floor(Math.random() * 100) + 1,
      title,
      description
    };
  }
  
  const [owner, repo] = repoFullName.split('/');
  if (!owner || !repo) {
    throw new Error("Invalid GITHUB_REPO format. Must be 'owner/repo'");
  }
  
  try {
    // Configure remote and push branch before raising the PR
    try {
      const { simpleGit } = await import('simple-git');
      const gitRepoPath = process.env.GIT_REPO_PATH || process.cwd();
      const git = simpleGit(gitRepoPath);
      
      const authenticatedUrl = `https://x-access-token:${token}@github.com/${repoFullName}.git`;
      
      const remotes = await git.getRemotes(false);
      const hasOrigin = remotes.some(r => r.name === 'origin');
      
      if (hasOrigin) {
        console.log('Updating existing remote origin with authentication token...');
        await git.remote(['set-url', 'origin', authenticatedUrl]);
      } else {
        console.log('Adding remote origin with authentication token...');
        await git.addRemote('origin', authenticatedUrl);
      }
      
      console.log(`Pushing branch "${currentBranch}" to remote origin...`);
      await git.push(['-u', 'origin', currentBranch]);
      console.log('Branch successfully pushed to GitHub!');
    } catch (pushErr) {
      console.error('Failed to push branch to GitHub:', pushErr);
      throw new Error(`Git push failed: ${pushErr.message}`);
    }

    const octokit = new Octokit({ auth: token });
    console.log(`Creating GitHub PR: ${owner}/${repo} (${currentBranch} -> ${targetBase})`);
    
    const response = await octokit.pulls.create({
      owner,
      repo,
      title,
      body: description,
      head: currentBranch,
      base: targetBase,
    });
    
    console.log(`Pull Request created successfully: #${response.data.number} - ${response.data.html_url}`);
    return {
      success: true,
      simulated: false,
      url: response.data.html_url,
      number: response.data.number,
      title: response.data.title,
      description: response.data.body
    };
  } catch (err) {
    console.error('Failed to create GitHub Pull Request:', err);
    throw new Error(`GitHub PR creation failed: ${err.message}`);
  }
}

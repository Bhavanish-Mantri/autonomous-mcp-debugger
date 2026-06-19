import { Octokit } from '@octokit/rest';
import dotenv from 'dotenv';
dotenv.config();

async function configureRepo() {
  const token = process.env.GITHUB_TOKEN;
  const repoFullName = process.env.GITHUB_REPO;
  const [owner, repo] = repoFullName.split('/');

  console.log(`Setting default branch of ${owner}/${repo} to master...`);
  try {
    const octokit = new Octokit({ auth: token });
    
    // Set default branch to master
    await octokit.repos.update({
      owner,
      repo,
      default_branch: 'master'
    });
    console.log('Default branch successfully set to master!');

    // Now delete the old fix branch from remote
    console.log('Deleting remote branch fix/typeerror-20260619...');
    await octokit.git.deleteRef({
      owner,
      repo,
      ref: 'heads/fix/typeerror-20260619'
    });
    console.log('Remote branch fix/typeerror-20260619 deleted!');
  } catch (err) {
    console.error('Error:', err.message);
  }
}

configureRepo();

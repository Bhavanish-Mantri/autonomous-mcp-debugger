import cron from 'node-cron';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { runAgent } from '../ai/agent.js';
import { parseLogs } from '../parser/logParser.js';

dotenv.config();

const workspaceRoot = process.env.GIT_REPO_PATH || process.cwd();
const logFilePath = process.env.LOG_FILE_PATH || path.join(workspaceRoot, 'logs', 'app.log');
const schedule = process.env.CRON_SCHEDULE || '*/1 * * * *';

console.log('\n==================================================');
console.log('   Autonomous Debugger Scheduler Daemon Started');
console.log(`   Monitoring Log:  ${logFilePath}`);
console.log(`   Schedule Cron:   ${schedule}`);
console.log('==================================================\n');

// Perform an initial check immediately on startup
checkLogsAndTriggerAgent();

// Register the node-cron task
cron.schedule(schedule, () => {
  console.log(`[${new Date().toISOString()}] Scheduled check running...`);
  checkLogsAndTriggerAgent();
});

/**
 * Checks logs for new errors and triggers the agent if any are found.
 */
async function checkLogsAndTriggerAgent() {
  try {
    if (!fs.existsSync(logFilePath)) {
      console.log(`Log file not found at: ${logFilePath}`);
      console.log('Waiting for application errors to be generated in logs/app.log...');
      return;
    }
    
    const errors = parseLogs(logFilePath, workspaceRoot);
    const errorsToProcess = errors.filter(err => err.sourceFile);
    
    if (errorsToProcess.length === 0) {
      console.log('No actionable errors detected in application logs.');
      return;
    }
    
    // Read local database of processed errors
    const processedErrorsPath = path.join(workspaceRoot, 'logs', 'processed_errors.json');
    let db = {};
    if (fs.existsSync(processedErrorsPath)) {
      try {
        db = JSON.parse(fs.readFileSync(processedErrorsPath, 'utf8'));
      } catch (_) {}
    }
    
    let hasNewError = false;
    for (const err of errorsToProcess) {
      const signature = `${err.errorType}:${err.errorMessage}:${err.sourceFile}:${err.lineNumber}`;
      if (!db[signature] || (db[signature].status !== 'resolved' && db[signature].status !== 'processing')) {
        hasNewError = true;
        break;
      }
    }
    
    if (hasNewError) {
      console.log('New unprocessed error detected in logs! Launching AI Debugging Agent...');
      await runAgent();
    } else {
      console.log('All errors in the log file have already been processed/resolved.');
    }
  } catch (err) {
    console.error('Error in scheduler check loop:', err);
  }
}

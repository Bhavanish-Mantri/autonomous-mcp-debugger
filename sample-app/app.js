import express from 'express';
import fs from 'fs';
import path from 'path';

const app = express();
const port = process.env.PORT || 3000;

// Logging function to write error details to logs/app.log
function logError(error) {
  const timestamp = new Date().toISOString();
  // Ensure error has name and message properties before accessing them
  const errorName = error && error.name ? error.name : 'UnknownError';
  const errorMessage = error && error.message ? error.message : 'No message available';
  const errorStack = error && error.stack ? error.stack : 'No stack trace available';

  const logMessage = `[${timestamp}] ERROR: ${errorName}: ${errorMessage}\n${errorStack}\n`;
  
  const logsDir = path.join(process.cwd(), 'logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
  
  fs.appendFileSync(path.join(logsDir, 'app.log'), logMessage, 'utf8');
  console.log(`[Sample App] Logged ${errorName} to logs/app.log`);
}

// Route 1: Triggers a TypeError
app.get('/user', (req, res) => {
  const user = { name: 'John Doe' };
  res.json({ name: user.name });
});

// Route 2: Triggers a ReferenceError
app.get('/config', (req, res) => {
  const activeConfig = { env: 'development', version: '1.0.0' };
  res.json({ config: activeConfig });
});

// Route 3: Healthy route
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logError(err);
  res.status(500).json({ error: err.message });
});

// Command Line Interface (CLI) mode to trigger errors directly without HTTP requests
const args = process.argv.slice(2);
if (args.includes('--trigger-typeerror')) {
  try {
    const user = undefined;
    // This line will throw a TypeError because user is undefined
    // FIX: Check if user is defined before accessing its properties
    const name = user ? user.name : 'User is undefined'; 
    console.log(`[Sample App] Triggered TypeError simulation. User name: ${name}`);
  } catch (err) {
    logError(err);
  }
  process.exit(0);
} else if (args.includes('--trigger-referenceerror')) {
  try {
    // This line will throw a ReferenceError because activeConfig is not defined
    const config = activeConfig; 
  } catch (err) {
    logError(err);
  }
  process.exit(0);
}

// Start listener if run directly (and not imported in Jest tests)
let server = null;
if (process.argv[1] && process.argv[1].endsWith('app.js')) {
  server = app.listen(port, () => {
    console.log(`[Sample App] Running on http://localhost:${port}`);
  });
}

export { app, server };

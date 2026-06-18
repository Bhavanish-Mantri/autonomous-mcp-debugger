import express from 'express';
import fs from 'fs';
import path from 'path';

const app = express();
const port = process.env.PORT || 3000;

// Logging function to write error details to logs/app.log
function logError(error) {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] ERROR: ${error.name}: ${error.message}\n${error.stack}\n`;
  
  const logsDir = path.join(process.cwd(), 'logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
  
  fs.appendFileSync(path.join(logsDir, 'app.log'), logMessage, 'utf8');
  console.log(`[Sample App] Logged ${error.name} to logs/app.log`);
}

// Route 1: Triggers a TypeError
app.get('/user', (req, res) => {
  const user = undefined;
  // Bug: Cannot read properties of undefined (reading 'name')
  res.json({ name: user.name });
});

// Route 2: Triggers a ReferenceError
app.get('/config', (req, res) => {
  // Bug: config is not defined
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
    const name = user.name;
  } catch (err) {
    logError(err);
  }
  process.exit(0);
} else if (args.includes('--trigger-referenceerror')) {
  try {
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

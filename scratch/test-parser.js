import { parseLogs } from '../src/parser/logParser.js';
import path from 'path';

const logPath = path.join(process.cwd(), 'logs', 'app.log');
const errors = parseLogs(logPath, process.cwd());

console.log('Parsed Errors Count:', errors.length);
console.log('Details:', JSON.stringify(errors, null, 2));

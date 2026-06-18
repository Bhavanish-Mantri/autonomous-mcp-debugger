import fs from 'fs';
import path from 'path';

/**
 * Parses the log file and returns a list of error objects.
 * @param {string} filePath - Path to the log file.
 * @param {string} workspaceRoot - The workspace root directory.
 * @returns {Array<Object>} List of parsed error objects.
 */
export function parseLogs(filePath, workspaceRoot = '') {
  if (!fs.existsSync(filePath)) {
    return [];
  }
  
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  
  const errors = [];
  let currentError = null;
  
  // Format: [YYYY-MM-DDTHH:mm:ss.sssZ] ERROR: TypeError: Message
  const timestampRegex = /^\[([^\]]+)\]\s+ERROR:\s+(.+)$/;
  const errorTypeRegex = /^(TypeError|ReferenceError|RangeError|SyntaxError|Error|Exception|UnhandledPromiseRejectionWarning):?\s*(.*)$/i;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Check if line matches a new error log entry
    const headerMatch = line.match(timestampRegex);
    if (headerMatch) {
      if (currentError) {
        finalizeError(currentError, workspaceRoot);
        errors.push(currentError);
      }
      
      const timestamp = headerMatch[1];
      const messagePart = headerMatch[2];
      
      const typeMatch = messagePart.match(errorTypeRegex);
      const errorType = typeMatch ? typeMatch[1] : 'Error';
      const errorMessage = typeMatch ? typeMatch[2] : messagePart;
      
      currentError = {
        timestamp,
        errorType,
        errorMessage,
        stackTraceLines: [],
        raw: line
      };
    } else if (currentError) {
      if (line.trim().startsWith('at ')) {
        currentError.stackTraceLines.push(line);
      }
      currentError.raw += '\n' + line;
    }
  }
  
  if (currentError) {
    finalizeError(currentError, workspaceRoot);
    errors.push(currentError);
  }
  
  return errors;
}

/**
 * Finalizes error processing by extracting source file and stack trace.
 * @param {Object} error - The error object to finalize.
 * @param {string} workspaceRoot - The workspace root.
 */
function finalizeError(error, workspaceRoot) {
  error.stackTrace = error.stackTraceLines.join('\n');
  
  error.sourceFile = null;
  error.lineNumber = null;
  error.columnNumber = null;
  
  for (const line of error.stackTraceLines) {
    const parsed = parseStackLine(line);
    if (parsed) {
      const isInternal = parsed.filePath.includes('node:internal') || 
                         parsed.filePath.includes('node_modules') || 
                         (!path.isAbsolute(parsed.filePath) && 
                          !parsed.filePath.startsWith('.') && 
                          !parsed.filePath.includes('/') && 
                          !parsed.filePath.includes('\\'));
      
      let isLocal = true;
      if (workspaceRoot) {
        const absolutePath = path.resolve(workspaceRoot, parsed.filePath).toLowerCase();
        const resolvedWorkspace = path.resolve(workspaceRoot).toLowerCase();
        isLocal = absolutePath.startsWith(resolvedWorkspace) && !absolutePath.includes('node_modules');
      }
      
      if (!isInternal && isLocal) {
        let relativePath = parsed.filePath;
        if (workspaceRoot && path.isAbsolute(parsed.filePath)) {
          relativePath = path.relative(workspaceRoot, parsed.filePath);
        }
        error.sourceFile = relativePath.replace(/\\/g, '/');
        error.lineNumber = parsed.lineNumber;
        error.columnNumber = parsed.columnNumber;
        break; // stop at first local stack trace line
      }
    }
  }
  
  delete error.stackTraceLines;
}

/**
 * Parses a single stack trace line to extract filePath, line and column.
 * @param {string} line - Stack trace line.
 * @returns {Object|null} File details or null.
 */
export function parseStackLine(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('at ')) return null;
  
  let pathWithLineCol = trimmed.substring(3);
  const parenMatch = pathWithLineCol.match(/\((.+)\)/);
  if (parenMatch) {
    pathWithLineCol = parenMatch[1];
  } else {
    const parts = pathWithLineCol.split(' ');
    pathWithLineCol = parts[parts.length - 1];
  }
  
  const lastColon = pathWithLineCol.lastIndexOf(':');
  if (lastColon === -1) return null;
  const secondLastColon = pathWithLineCol.lastIndexOf(':', lastColon - 1);
  if (secondLastColon === -1) return null;
  
  let filePath = pathWithLineCol.substring(0, secondLastColon);
  if (filePath.startsWith('file://')) {
    filePath = filePath.substring(7);
    if (filePath.startsWith('/') && filePath.match(/^\/[A-Za-z]:/)) {
      filePath = filePath.substring(1);
    }
  }
  const lineNum = parseInt(pathWithLineCol.substring(secondLastColon + 1, lastColon), 10);
  const colNum = parseInt(pathWithLineCol.substring(lastColon + 1), 10);
  
  if (isNaN(lineNum) || isNaN(colNum)) return null;
  
  return { filePath, lineNumber: lineNum, columnNumber: colNum };
}

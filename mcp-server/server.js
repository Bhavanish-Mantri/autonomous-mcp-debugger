import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import * as tools from './tools/projectTools.js';

const server = new Server(
  {
    name: 'autonomous-debugger-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Register list of tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'get_logs',
        description: 'Retrieve parsed application error logs from logs/app.log.',
        inputSchema: {
          type: 'object',
          properties: {
            limit: { type: 'number', description: 'Maximum number of error entries to retrieve. Default is 50.' }
          }
        }
      },
      {
        name: 'read_file',
        description: 'Read the full contents of a source code file. Path must be relative to project root.',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string', description: 'Relative file path (e.g. \'src/app.js\').' }
          },
          required: ['path']
        }
      },
      {
        name: 'write_file',
        description: 'Write content to a file. Overwrites existing content. Path must be relative to project root.',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string', description: 'Relative file path.' },
            content: { type: 'string', description: 'Full contents of the file.' }
          },
          required: ['path', 'content']
        }
      },
      {
        name: 'list_project_files',
        description: 'List all files in the project structure, recursively, excluding node_modules and .git.',
        inputSchema: {
          type: 'object',
          properties: {}
        }
      },
      {
        name: 'create_branch',
        description: 'Create and checkout a new Git branch for resolving the issue.',
        inputSchema: {
          type: 'object',
          properties: {
            branch_name: { type: 'string', description: 'The branch name to create.' }
          },
          required: ['branch_name']
        }
      },
      {
        name: 'commit_changes',
        description: 'Commit all modified code changes in the repository.',
        inputSchema: {
          type: 'object',
          properties: {
            message: { type: 'string', description: 'The commit message describing the fix.' }
          },
          required: ['message']
        }
      },
      {
        name: 'create_pull_request',
        description: 'Create a GitHub Pull Request for the committed branch.',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'PR Title.' },
            description: { type: 'string', description: 'PR Description details.' }
          },
          required: ['title', 'description']
        }
      },
      {
        name: 'run_tests',
        description: 'Execute the project test suite using npm test or similar.',
        inputSchema: {
          type: 'object',
          properties: {
            command: { type: 'string', description: 'The command to run. Defaults to \'npm test\'.' }
          }
        }
      }
    ]
  };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  
  console.error(`[MCP Server] Executing tool "${name}" with arguments:`, JSON.stringify(args));
  
  try {
    let result;
    switch (name) {
      case 'get_logs': {
        const limit = args?.limit || 50;
        result = tools.getLogs(limit);
        break;
      }
      case 'read_file': {
        const filePath = args?.path;
        if (!filePath) throw new Error('Path argument is required');
        result = tools.readFile(filePath);
        break;
      }
      case 'write_file': {
        const filePath = args?.path;
        const content = args?.content;
        if (!filePath || content === undefined) throw new Error('Path and content arguments are required');
        result = tools.writeFile(filePath, content);
        break;
      }
      case 'list_project_files': {
        result = tools.listProjectFiles();
        break;
      }
      case 'create_branch': {
        const branchName = args?.branch_name;
        if (!branchName) throw new Error('branch_name argument is required');
        result = await tools.createBranch(branchName);
        break;
      }
      case 'commit_changes': {
        const message = args?.message;
        if (!message) throw new Error('message argument is required');
        result = await tools.commitChanges(message);
        break;
      }
      case 'create_pull_request': {
        const title = args?.title;
        const description = args?.description;
        if (!title || !description) throw new Error('title and description arguments are required');
        result = await tools.createPullRequest(title, description);
        break;
      }
      case 'run_tests': {
        const command = args?.command || 'npm test';
        result = await tools.runTests(command);
        break;
      }
      default:
        throw new Error(`Tool not found: ${name}`);
    }
    
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2)
        }
      ]
    };
  } catch (err) {
    console.error(`[MCP Server Error] Failed tool "${name}":`, err);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ error: err.message }, null, 2)
        }
      ],
      isError: true
    };
  }
});

// Start the server using Stdio transport
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[MCP Server] Autonomous Debugger MCP Server running on stdio transport');
}

main().catch((err) => {
  console.error('[MCP Server Crash] Error in main loop:', err);
  process.exit(1);
});

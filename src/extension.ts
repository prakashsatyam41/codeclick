// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from "vscode";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { getPrompts } from "./prompts";

export function activate(context: vscode.ExtensionContext) {
  // Get prompts for this extension
  const prompts = getPrompts(context.extensionPath);

  // Setup storage and initialize prompts
  const storageManager = new SmartContextManager(context);
  storageManager.initializePrompts(prompts);

  // Register the chat participant
  const participant = vscode.chat.createChatParticipant("codeclick", handler);
  participant.iconPath = vscode.Uri.joinPath(context.extensionUri, "icon.png");

  // Define available commands
  participant.followupProvider = {
    provideFollowups(
      result: vscode.ChatResult,
      context: vscode.ChatContext,
      token: vscode.CancellationToken
    ) {
      return [
        {
          prompt: "scan",
          label: "🔍 Scan Code",
          command: "scan",
        },
        {
          prompt: "change",
          label: "🔧 Make Changes",
          command: "change",
        },
        {
          prompt: "test",
          label: "🧪 Improve Tests",
          command: "test",
        },
      ];
    },
  };

  context.subscriptions.push(participant);

  // Chat request handler
  async function handler(
    request: vscode.ChatRequest,
    context: vscode.ChatContext,
    stream: vscode.ChatResponseStream,
    token: vscode.CancellationToken
  ): Promise<vscode.ChatResult> {
    // Parse the command from the request
    const command = request.command || "scan"; // Default to scan if no command specified

    let title = "";

    switch (command.toLowerCase()) {
      case "scan":
        title = "Code Scanning";
        break;
      case "change":
        title = "Code Changes";
        break;
      case "test":
        title = "Test Improvement";
        break;
      default:
        // If no specific command, show available options
        stream.markdown(`## CodeClick Assistant

Available commands:
- \`@codeclick /scan\` - Deep dive repository analysis
- \`@codeclick /change\` - Make code changes with phased workflow  
- \`@codeclick /test\` - Generate and improve unit tests

What would you like to do?`);
        return { metadata: { command: "help" } };
    }

    const userInput =
      request.prompt.trim() || "Please proceed with the analysis.";

    // Use Seamless Smart Context Switching
    await executeSeamlessly(command, userInput, title, stream, storageManager);

    return { metadata: { command: command } };
  }

  // Seamless execution with clipboard integration
  async function executeSeamlessly(
    command: string,
    userInput: string,
    title: string,
    stream: vscode.ChatResponseStream,
    storage: SmartContextManager
  ) {
    try {
      // Step 1: Set the active workflow context
      await storage.setActiveWorkflow(command, userInput);

      // Step 2: Prepare the message for Copilot
      const copilotMessage = `@copilot follow the workflow in .codeclick/current-workflow.md. ${userInput}`;

      // Step 3: Copy to clipboard and open Copilot Chat
      await vscode.env.clipboard.writeText(copilotMessage);
      await vscode.commands.executeCommand("workbench.action.chat.open");

      // Step 4: Show success message
      stream.markdown(`🚀 **${title}** - Ready!

✅ **Workflow context created**
✅ **Copilot Chat opened**  
✅ **Command copied to clipboard**

**🎯 Just paste (\`Ctrl+V\`) and press Enter in Copilot Chat!**

Your ${command} workflow will execute automatically with full context.`);
    } catch (error) {
      console.error("Seamless execution failed:", error);
      stream.markdown(`❌ **Failed to execute ${title}**

Error: ${error instanceof Error ? error.message : "Unknown error"}

Please try: \`@copilot follow the workflow in .codeclick/current-workflow.md\``);
    }
  }

  // Clear context command
  const clearCommand = vscode.commands.registerCommand(
    "codeclick.clear",
    async () => {
      await storageManager.clearActiveWorkflow();
      vscode.window.showInformationMessage("✅ CodeClick context cleared!");
    }
  );

  // Register existing commands (keeping backward compatibility)
  const scanCommand = vscode.commands.registerCommand(
    "codeclick.codescan",
    () => {
      vscode.window.showInformationMessage(
        "Use @codeclick /scan in Copilot Chat for better experience!"
      );
    }
  );

  const changeCommand = vscode.commands.registerCommand(
    "codeclick.codechange",
    () => {
      vscode.window.showInformationMessage(
        "Use @codeclick /change in Copilot Chat for better experience!"
      );
    }
  );

  const testCommand = vscode.commands.registerCommand(
    "codeclick.codetest",
    () => {
      vscode.window.showInformationMessage(
        "Use @codeclick /test in Copilot Chat for better experience!"
      );
    }
  );

  context.subscriptions.push(
    clearCommand,
    scanCommand,
    changeCommand,
    testCommand
  );
}

// Smart Context Manager Class
class SmartContextManager {
  private storagePath: string;
  private contextFile: string;
  private prompts: any = {};

  constructor(private context: vscode.ExtensionContext) {
    // Create storage path in the current workspace
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (workspaceFolder) {
      // Store in workspace .codeclick folder
      this.storagePath = path.join(workspaceFolder.uri.fsPath, ".codeclick");
      this.contextFile = path.join(this.storagePath, "current-workflow.md");
    } else {
      // Fallback to global storage if no workspace
      this.storagePath = path.join(
        context.globalStorageUri.fsPath,
        "codeclick"
      );
      this.contextFile = path.join(this.storagePath, "current-workflow.md");
    }
    this.ensureStorageDirectory();
  }

  private ensureStorageDirectory() {
    try {
      if (!fs.existsSync(this.storagePath)) {
        fs.mkdirSync(this.storagePath, { recursive: true });

        // Create .gitignore to exclude from version control
        const gitignorePath = path.join(this.storagePath, ".gitignore");
        fs.writeFileSync(gitignorePath, "current-workflow.md\n*.tmp\n", "utf8");

        // Create README to explain the folder
        const readmePath = path.join(this.storagePath, "README.md");
        fs.writeFileSync(
          readmePath,
          `# CodeClick Context

This folder contains context files that help Copilot understand your development workflows.

- \`current-workflow.md\` - Active workflow context (auto-generated)
- \`.gitignore\` - Excludes temporary files from version control

These files are used by the CodeClick extension to provide seamless AI assistance.
`,
          "utf8"
        );
      }
    } catch (error) {
      console.error("Failed to create storage directory:", error);
    }
  }

  async initializePrompts(prompts: any) {
    this.prompts = prompts;
    console.log(
      `CodeClick context manager initialized at: ${this.storagePath}`
    );
  }

  async setActiveWorkflow(command: string, userInput: string) {
    const promptText = this.prompts[command] || `Execute ${command} workflow`;

    const contextContent = `# Active CodeClick Workflow: ${command.toUpperCase()}

## Current Task
${userInput}

## Workflow Instructions
${promptText}

## Context
This file provides context for the current development workflow. When working with this codebase, please follow the workflow instructions above.

---
*Generated by CodeClick extension - ${new Date().toISOString()}*
`;

    try {
      fs.writeFileSync(this.contextFile, contextContent, "utf8");
      console.log(`Active workflow set to: ${command}`);
    } catch (error) {
      console.error("Failed to set active workflow:", error);
      throw error;
    }
  }

  async clearActiveWorkflow() {
    try {
      if (fs.existsSync(this.contextFile)) {
        fs.unlinkSync(this.contextFile);
      }
      console.log("Active workflow cleared");
    } catch (error) {
      console.error("Failed to clear active workflow:", error);
    }
  }

  getContextPath(): string {
    return this.contextFile;
  }

  getStoragePath(): string {
    return this.storagePath;
  }
}

export function deactivate() {}

// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from "vscode";
import { getPrompts } from "./prompts";

export function activate(context: vscode.ExtensionContext) {
  // Get prompts for this extension
  const prompts = getPrompts(context.extensionPath);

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

    let promptText = "";
    let title = "";

    switch (command.toLowerCase()) {
      case "scan":
        promptText = prompts.scan;
        title = "Code Scanning";
        break;
      case "change":
        promptText = prompts.change;
        title = "Code Changes";
        break;
      case "test":
        promptText = prompts.test;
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

    // Create messages for the language model
    const messages: vscode.LanguageModelChatMessage[] = [
      vscode.LanguageModelChatMessage.User(promptText),
    ];

    // Add user's additional input if provided
    if (request.prompt.trim()) {
      messages.push(vscode.LanguageModelChatMessage.User(request.prompt));
    } else {
      messages.push(
        vscode.LanguageModelChatMessage.User(
          "Please proceed with the analysis."
        )
      );
    }

    try {
      // Get available language models
      const models = await vscode.lm.selectChatModels({
        vendor: "copilot",
        family: "gpt-4",
      });

      if (models.length === 0) {
        stream.markdown(
          "❌ No Copilot models available. Please ensure GitHub Copilot is properly configured."
        );
        return { metadata: { command: command, error: "no_models" } };
      }

      const model = models[0];

      // Send request to the language model
      const chatResponse = await model.sendRequest(messages, {}, token);

      // Stream the response from the model
      for await (const fragment of chatResponse.text) {
        stream.markdown(fragment);
      }
    } catch (error) {
      console.error("CodeClick chat error:", error);
      stream.markdown(
        `❌ Error: ${
          error instanceof Error ? error.message : "Unknown error occurred"
        }`
      );
      return { metadata: { command: command, error: "request_failed" } };
    }

    return { metadata: { command: command } };
  }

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

  context.subscriptions.push(scanCommand, changeCommand, testCommand);
}

export function deactivate() {}

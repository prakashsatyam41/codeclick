// Prompts for CodeClick extension
import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";

// Function to load prompt from markdown file
function loadPromptFromFile(extensionPath: string, fileName: string): string {
  try {
    // Try multiple possible paths for the prompt files
    const possiblePaths = [
      path.join(extensionPath, "dist", "prompts", fileName), // Bundled extension (priority)
      path.join(extensionPath, "src", "prompts", fileName), // Development
      path.join(extensionPath, "prompts", fileName), // Alternative
      path.join(extensionPath, "out", "prompts", fileName), // Alternative build
    ];

    for (const filePath of possiblePaths) {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf8").trim();
        console.log(`CodeClick: Loaded prompt from ${filePath}`);
        return content;
      }
    }

    console.log(
      `CodeClick: Could not find ${fileName} in any of these paths:`,
      possiblePaths
    );
  } catch (error) {
    console.error(`CodeClick: Error loading prompt ${fileName}:`, error);
  }

  // Return fallback prompt if file doesn't exist
  console.log(`CodeClick: Using fallback prompt for ${fileName}`);
  return getDefaultPrompt(fileName);
}

// Default prompts as fallback
function getDefaultPrompt(fileName: string): string {
  const defaults: Record<string, string> = {
    "scan.md": `You are an expert system design assistant.
Generate a detailed System Design Document (SDD) for this repository.
Include architecture, modules, dependencies, and workflows.`,

    "change.md": `You are an expert system design assistant.
Generate a detailed System Design Document (SDD) for this repository.
Include architecture, modules, dependencies, and workflows.`,

    "test.md": `You are an expert testing assistant.
Generate a comprehensive test plan for this repository.
Include unit tests, integration tests, and end-to-end tests.`,
  };

  return defaults[fileName] || "Default prompt not found.";
}

export function getPrompts(extensionPath: string) {
  return {
    get scan() {
      return loadPromptFromFile(extensionPath, "scan.md");
    },
    get change() {
      return loadPromptFromFile(extensionPath, "change.md");
    },
    get test() {
      return loadPromptFromFile(extensionPath, "test.md");
    },
  };
}

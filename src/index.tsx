#!/usr/bin/env node
import React from 'react';
import { render } from 'ink';
import { App } from './components/App';
import * as fs from 'fs';
import * as path from 'path';

function printUsage() {
  console.log(`
JSON Navigator - Terminal JSON Browser & Editor

Usage:
  json-nav <file.json>                     Browse/Edit a JSON file
  json-nav <file1.json> <file2.json>       Diff two JSON files
  json-nav --help                          Show this help
  json-nav --demo                          Load the demo sample file
  json-nav --large-demo                    Load the large sample file
  json-nav --diff-demo                     Load diff demo with sample files

Examples:
  json-nav data.json
  json-nav examples/sample.json
  json-nav file1.json file2.json

Key Features:
  📂 Tree view with collapsible nodes
  ⌨️  Vim-style keyboard navigation
  ✏️  In-place JSON editing with undo/redo
  🔍 JSON path search with highlighting
  🎯 Filter by type, key pattern, or value
  📊 Multi-document diff comparison
  🛡️  JSON Schema validation and generation
  📤 Export subtrees to new JSON files
  📊 Statistics and file overview
  `);
}

function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printUsage();
    return;
  }

  let filePath: string;
  let secondFilePath: string | undefined;

  if (args.includes('--diff-demo')) {
    filePath = path.join(__dirname, '..', 'examples', 'sample.json');
    secondFilePath = path.join(__dirname, '..', 'examples', 'sample-modified.json');
  } else if (args.includes('--demo')) {
    filePath = path.join(__dirname, '..', 'examples', 'sample.json');
  } else if (args.includes('--large-demo')) {
    filePath = path.join(__dirname, '..', 'examples', 'large-sample.json');
  } else if (args.length >= 2) {
    filePath = args[0];
    secondFilePath = args[1];
  } else {
    filePath = args[0];
  }

  if (!fs.existsSync(filePath)) {
    console.error(`Error: File not found: ${filePath}`);
    process.exit(1);
  }

  if (secondFilePath && !fs.existsSync(secondFilePath)) {
    console.error(`Error: File not found: ${secondFilePath}`);
    process.exit(1);
  }

  try {
    console.error(`\n📂 JSON Navigator - Loading ${filePath}...`);
    if (secondFilePath) {
      console.error(`📊 Diff mode: comparing with ${secondFilePath}`);
    }
    console.error('💡 Press ? for help, q to quit\n');

    render(<App filePath={filePath} secondFilePath={secondFilePath} />);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();

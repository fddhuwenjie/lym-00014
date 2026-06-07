#!/usr/bin/env node
import React from 'react';
import { render } from 'ink';
import { App } from './components/App';
import * as fs from 'fs';
import * as path from 'path';

function printUsage() {
  console.log(`
JSON Navigator - Terminal JSON Browser

Usage:
  json-nav <file.json>          Browse a JSON file
  json-nav --help               Show this help
  json-nav --demo               Load the demo sample file
  json-nav --large-demo         Load the large sample file

Examples:
  json-nav data.json
  json-nav examples/sample.json

Key Features:
  📂 Tree view with collapsible nodes
  ⌨️  Vim-style keyboard navigation
  🔍 JSON path search with highlighting
  🎯 Filter by type, key pattern, or value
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

  if (args.includes('--demo')) {
    filePath = path.join(__dirname, '..', 'examples', 'sample.json');
  } else if (args.includes('--large-demo')) {
    filePath = path.join(__dirname, '..', 'examples', 'large-sample.json');
  } else {
    filePath = args[0];
  }

  if (!fs.existsSync(filePath)) {
    console.error(`Error: File not found: ${filePath}`);
    process.exit(1);
  }

  try {
    console.error(`\n📂 JSON Navigator - Loading ${filePath}...`);
    console.error('💡 Press ? for help, q to quit\n');

    render(<App filePath={filePath} />);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();

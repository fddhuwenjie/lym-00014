import React from 'react';
import { Text } from 'ink';
import chalk from 'chalk';
import { TreeNode as TreeNodeType, NodeType, DiffStatus } from '../types';

interface TreeNodeProps {
  node: TreeNodeType;
  isSelected: boolean;
  showLineNumbers: boolean;
  lineNumber: number;
  side?: 'left' | 'right';
}

const typeColors: Record<NodeType, chalk.Chalk> = {
  object: chalk.magenta,
  array: chalk.cyan,
  string: chalk.green,
  number: chalk.yellow,
  boolean: chalk.blue,
  null: chalk.gray,
};

const diffStatusColors: Record<DiffStatus, chalk.Chalk> = {
  added: chalk.green,
  removed: chalk.red,
  changed: chalk.yellow,
  unchanged: chalk.gray,
};

const diffStatusLabels: Record<DiffStatus, string> = {
  added: '+',
  removed: '-',
  changed: '~',
  unchanged: ' ',
};

const typeLabels: Record<NodeType, string> = {
  object: 'obj',
  array: 'arr',
  string: 'str',
  number: 'num',
  boolean: 'bool',
  null: 'null',
};

function formatValue(node: TreeNodeType): string {
  const { type, value, size } = node;

  switch (type) {
    case 'object':
      return `{${size} key${size !== 1 ? 's' : ''}}`;
    case 'array':
      return `[${size} item${size !== 1 ? 's' : ''}]`;
    case 'string': {
      const str = value as string;
      const maxLen = 60;
      const truncated = str.length > maxLen ? str.slice(0, maxLen) + '...' : str;
      return `"${truncated}"`;
    }
    case 'number':
      return String(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'null':
      return 'null';
    default:
      return String(value);
  }
}

function renderIndent(depth: number, node: TreeNodeType): string {
  let indent = '';
  for (let i = 0; i < depth; i++) {
    indent += '  ';
  }

  if (node.type === 'object' || node.type === 'array') {
    const icon = node.isCollapsed ? '▶' : '▼';
    indent += icon + ' ';
  } else {
    indent += '  ';
  }

  return indent;
}

export const TreeNodeComponent: React.FC<TreeNodeProps> = ({
  node,
  isSelected,
  showLineNumbers,
  lineNumber,
  side,
}) => {
  const indent = renderIndent(node.depth, node);
  const typeColor = typeColors[node.type];
  const typeLabel = `[${typeLabels[node.type]}]`;
  const keyText = node.depth === 0 ? '<root>' : node.key;
  const valueText = formatValue(node);

  let diffPrefix = '';
  let diffColor: chalk.Chalk | undefined;
  if (node.diffStatus) {
    diffPrefix = diffStatusLabels[node.diffStatus] + ' ';
    diffColor = diffStatusColors[node.diffStatus];
  }

  const hasSchemaError = !!node.schemaError;
  const isModified = !!node.isModified;

  let content;
  if (node.type === 'object' || node.type === 'array') {
    content = (
      <>
        <Text bold color={isSelected ? 'white' : hasSchemaError ? 'red' : 'yellow'}>
          {keyText}
        </Text>
        <Text> </Text>
        <Text color={isSelected ? 'white' : 'gray'}>:</Text>
        <Text> </Text>
        <Text color={isSelected ? 'white' : undefined}>
          {diffColor ? diffColor(valueText) : typeColor(valueText)}
        </Text>
        <Text color="gray"> {diffColor ? diffColor(typeLabel) : typeColor(typeLabel)}</Text>
      </>
    );
  } else {
    content = (
      <>
        <Text bold color={isSelected ? 'white' : hasSchemaError ? 'red' : 'yellow'}>
          {keyText}
        </Text>
        <Text> </Text>
        <Text color={isSelected ? 'white' : 'gray'}>:</Text>
        <Text> </Text>
        <Text color={isSelected ? 'white' : undefined}>
          {diffColor ? diffColor(valueText) : typeColor(valueText)}
        </Text>
        <Text color="gray"> {diffColor ? diffColor(typeLabel) : typeColor(typeLabel)}</Text>
      </>
    );
  }

  let bgColor: string | undefined;
  if (node.isHighlighted) {
    bgColor = 'blackBright';
  }
  if (isModified && !isSelected) {
    bgColor = bgColor || undefined;
  }
  if (hasSchemaError && !isSelected) {
    bgColor = bgColor || undefined;
  }
  if (node.diffStatus === 'added' && !isSelected) {
    bgColor = 'green';
  } else if (node.diffStatus === 'removed' && !isSelected) {
    bgColor = 'red';
  } else if (node.diffStatus === 'changed' && !isSelected) {
    bgColor = 'yellow';
  }
  if (isSelected) {
    bgColor = 'blue';
  }

  const lineNumStr = showLineNumbers
    ? chalk.gray(`${String(lineNumber).padStart(4)} `)
    : '';

  const pathStr = chalk.gray(`  ${node.path || '/'}`);

  let schemaErrorIndicator = '';
  if (hasSchemaError) {
    schemaErrorIndicator = chalk.red(' ⚠');
  }

  let modifiedIndicator = '';
  if (isModified && !hasSchemaError) {
    modifiedIndicator = chalk.yellow(' *');
  }

  return (
    <Text backgroundColor={bgColor}>
      <Text>{lineNumStr}</Text>
      <Text>{diffPrefix}</Text>
      <Text>{indent}</Text>
      {content}
      <Text>{pathStr}</Text>
      <Text>{schemaErrorIndicator}</Text>
      <Text>{modifiedIndicator}</Text>
    </Text>
  );
};

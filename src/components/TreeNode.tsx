import React from 'react';
import { Text } from 'ink';
import chalk from 'chalk';
import { TreeNode as TreeNodeType, NodeType } from '../types';

interface TreeNodeProps {
  node: TreeNodeType;
  isSelected: boolean;
  showLineNumbers: boolean;
  lineNumber: number;
}

const typeColors: Record<NodeType, chalk.Chalk> = {
  object: chalk.magenta,
  array: chalk.cyan,
  string: chalk.green,
  number: chalk.yellow,
  boolean: chalk.blue,
  null: chalk.gray,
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
      const maxLen = 80;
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
}) => {
  const indent = renderIndent(node.depth, node);
  const typeColor = typeColors[node.type];
  const typeLabel = `[${typeLabels[node.type]}]`;
  const keyText = node.depth === 0 ? '<root>' : node.key;
  const valueText = formatValue(node);

  let content;
  if (node.type === 'object' || node.type === 'array') {
    content = (
      <>
        <Text bold color={isSelected ? 'white' : 'yellow'}>{keyText}</Text>
        <Text> </Text>
        <Text color={isSelected ? 'white' : 'gray'}>:</Text>
        <Text> </Text>
        <Text color={isSelected ? 'white' : undefined}>
          {typeColor(valueText)}
        </Text>
        <Text color="gray"> {typeColor(typeLabel)}</Text>
      </>
    );
  } else {
    content = (
      <>
        <Text bold color={isSelected ? 'white' : 'yellow'}>{keyText}</Text>
        <Text> </Text>
        <Text color={isSelected ? 'white' : 'gray'}>:</Text>
        <Text> </Text>
        <Text color={isSelected ? 'white' : undefined}>
          {typeColor(valueText)}
        </Text>
        <Text color="gray"> {typeColor(typeLabel)}</Text>
      </>
    );
  }

  let bgColor: string | undefined;
  if (node.isHighlighted) {
    bgColor = 'blackBright';
  }
  if (isSelected) {
    bgColor = 'blue';
  }

  const lineNumStr = showLineNumbers
    ? chalk.gray(`${String(lineNumber).padStart(4)} `)
    : '';

  const pathStr = chalk.gray(`  ${node.path || '/'}`);

  return (
    <Text backgroundColor={bgColor}>
      <Text>{lineNumStr}</Text>
      <Text>{indent}</Text>
      {content}
      <Text>{pathStr}</Text>
    </Text>
  );
};

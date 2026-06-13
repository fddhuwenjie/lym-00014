import * as fs from 'fs';
import { JsonValue, NodeType, TreeNode, TreeState, Statistics } from './types';

export function getValueType(value: JsonValue): NodeType {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const t = typeof value;
  if (t === 'object') return 'object';
  return t as NodeType;
}

export function getValueSize(value: JsonValue): number {
  if (value === null) return 1;
  if (Array.isArray(value)) return value.length;
  if (typeof value === 'object') return Object.keys(value).length;
  return 1;
}

let nodeIdCounter = 0;
function generateId(): string {
  return `node_${++nodeIdCounter}`;
}

export function buildTree(
  value: JsonValue,
  key: string,
  path: string,
  depth: number,
  parentId: string | null,
  nodes: Map<string, TreeNode>
): TreeNode {
  const id = generateId();
  const type = getValueType(value);
  const size = getValueSize(value);

  const node: TreeNode = {
    id,
    key,
    path,
    type,
    value,
    depth,
    parentId,
    children: [],
    isCollapsed: depth > 1,
    isFiltered: false,
    isHighlighted: false,
    size,
  };

  nodes.set(id, node);

  if (type === 'object' && value !== null) {
    const obj = value as Record<string, JsonValue>;
    for (const [childKey, childValue] of Object.entries(obj)) {
      const childPath = path === '' ? childKey : `${path}.${childKey}`;
      const childNode = buildTree(
        childValue,
        childKey,
        childPath,
        depth + 1,
        id,
        nodes
      );
      node.children.push(childNode);
    }
  } else if (type === 'array') {
    const arr = value as JsonValue[];
    for (let i = 0; i < arr.length; i++) {
      const childKey = `[${i}]`;
      const childPath = `${path}[${i}]`;
      const childNode = buildTree(
        arr[i],
        childKey,
        childPath,
        depth + 1,
        id,
        nodes
      );
      node.children.push(childNode);
    }
  }

  return node;
}

export function flattenTree(root: TreeNode, nodes: Map<string, TreeNode>): TreeNode[] {
  const result: TreeNode[] = [];

  function traverse(node: TreeNode) {
    result.push(node);
    if (!node.isCollapsed) {
      for (const child of node.children) {
        traverse(child);
      }
    }
  }

  traverse(root);
  return result;
}

export function parseJsonFile(filePath: string): { treeState: TreeState; stats: Statistics } {
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  const fileSize = Buffer.byteLength(fileContent, 'utf-8');

  const parsed = JSON.parse(fileContent) as JsonValue;
  nodeIdCounter = 0;

  const nodes = new Map<string, TreeNode>();
  const root = buildTree(parsed, '<root>', '', 0, null, nodes);
  const flatList = flattenTree(root, nodes);

  const typeCounts: Record<NodeType, number> = {
    object: 0,
    array: 0,
    string: 0,
    number: 0,
    boolean: 0,
    null: 0,
  };

  let maxDepth = 0;
  let maxArrayLength = 0;
  let maxObjectKeys = 0;

  for (const node of nodes.values()) {
    typeCounts[node.type]++;
    if (node.depth > maxDepth) maxDepth = node.depth;
    if (node.type === 'array' && node.size > maxArrayLength) {
      maxArrayLength = node.size;
    }
    if (node.type === 'object' && node.size > maxObjectKeys) {
      maxObjectKeys = node.size;
    }
  }

  const stats: Statistics = {
    totalNodes: nodes.size,
    maxDepth,
    typeCounts,
    maxArrayLength,
    maxObjectKeys,
    fileSize,
  };

  const treeState: TreeState = {
    nodes,
    rootId: root.id,
    flatList,
    visibleList: [...flatList],
    selectedIndex: 0,
    scrollOffset: 0,
  };

  return { treeState, stats };
}

export function getVisibleNodes(treeState: TreeState): TreeNode[] {
  return treeState.visibleList.filter((n) => !n.isFiltered);
}

export function findNodeByPath(treeState: TreeState, path: string): TreeNode | null {
  for (const node of treeState.nodes.values()) {
    if (node.path === path) return node;
  }
  return null;
}

export function expandToNode(treeState: TreeState, node: TreeNode): void {
  let currentId = node.parentId;
  while (currentId) {
    const parent = treeState.nodes.get(currentId);
    if (parent) {
      parent.isCollapsed = false;
      currentId = parent.parentId;
    } else {
      break;
    }
  }
  treeState.flatList = flattenTree(treeState.nodes.get(treeState.rootId)!, treeState.nodes);
  treeState.visibleList = [...treeState.flatList];
}

export function getSubtreeJson(node: TreeNode): JsonValue {
  return JSON.parse(JSON.stringify(node.value));
}

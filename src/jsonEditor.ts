import * as fs from 'fs';
import {
  TreeNode,
  TreeState,
  JsonValue,
  NodeType,
  UndoStack,
  UndoStackEntry,
} from './types';
import {
  getValueType,
  getValueSize,
  flattenTree,
  getVisibleNodes,
  buildTree,
} from './jsonParser';
import {
  pushUndoEntry,
  createEditEntry,
  createDeleteEntry,
  createAppendEntry,
  createRenameEntry,
  createNewKeyEntry,
} from './undoStack';

let editNodeIdCounter = 1000000;
function generateEditId(): string {
  return `edit_node_${++editNodeIdCounter}`;
}

function parseValueFromString(str: string): { value: JsonValue; type: NodeType } {
  const trimmed = str.trim();

  if (trimmed === 'null' || trimmed === 'NULL' || trimmed === 'Null') {
    return { value: null, type: 'null' };
  }

  if (trimmed === 'true' || trimmed === 'TRUE' || trimmed === 'True') {
    return { value: true, type: 'boolean' };
  }
  if (trimmed === 'false' || trimmed === 'FALSE' || trimmed === 'False') {
    return { value: false, type: 'boolean' };
  }

  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return { value: trimmed.slice(1, -1), type: 'string' };
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return { value: trimmed.slice(1, -1), type: 'string' };
  }

  if (/^-?\d+$/.test(trimmed)) {
    const num = parseInt(trimmed, 10);
    if (!isNaN(num)) {
      return { value: num, type: 'number' };
    }
  }

  if (/^-?\d+\.\d+$/.test(trimmed) || /^-?\d+e-?\d+$/i.test(trimmed)) {
    const num = parseFloat(trimmed);
    if (!isNaN(num)) {
      return { value: num, type: 'number' };
    }
  }

  try {
    const parsed = JSON.parse(trimmed);
    return { value: parsed, type: getValueType(parsed) };
  } catch {
    return { value: str, type: 'string' };
  }
}

export function editNodeValue(
  treeState: TreeState,
  nodeId: string,
  newValueStr: string,
  undoStack: UndoStack
): { success: boolean; message: string } {
  const node = treeState.nodes.get(nodeId);
  if (!node) {
    return { success: false, message: 'Node not found' };
  }

  if (node.type === 'object' || node.type === 'array') {
    return { success: false, message: 'Cannot edit container values directly' };
  }

  const { value: newValue, type: newType } = parseValueFromString(newValueStr);
  const oldValue = node.value;
  const oldType = node.type;

  if (JSON.stringify(oldValue) === JSON.stringify(newValue)) {
    return { success: true, message: 'No changes made' };
  }

  const undoEntry = createEditEntry(node, oldValue, newValue, oldType, newType);
  pushUndoEntry(undoStack, undoEntry);

  node.value = newValue;
  node.type = newType;
  node.size = getValueSize(newValue);
  node.isModified = true;

  rebuildTreeFromRoot(treeState);

  return { success: true, message: `Updated value: ${formatValueForDisplay(newValue)}` };
}

function formatValueForDisplay(value: JsonValue): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return `"${value}"`;
  return String(value);
}

export function deleteNode(
  treeState: TreeState,
  nodeId: string,
  undoStack: UndoStack
): { success: boolean; message: string; deletedPath?: string } {
  const node = treeState.nodes.get(nodeId);
  if (!node) {
    return { success: false, message: 'Node not found' };
  }

  if (!node.parentId) {
    return { success: false, message: 'Cannot delete root node' };
  }

  const parent = treeState.nodes.get(node.parentId);
  if (!parent) {
    return { success: false, message: 'Parent node not found' };
  }

  const parentChildren = [...parent.children];
  const deletedChildren = collectAllChildren(node, treeState);

  const undoEntry = createDeleteEntry(node, parentChildren, deletedChildren);
  pushUndoEntry(undoStack, undoEntry);

  const deletedPath = node.path;

  if (parent.type === 'array') {
    const index = parent.children.findIndex((c) => c.id === node.id);
    if (index >= 0) {
      parent.children.splice(index, 1);
      const arrValue = parent.value as JsonValue[];
      arrValue.splice(index, 1);
      parent.size = arrValue.length;
    }
  } else if (parent.type === 'object') {
    const index = parent.children.findIndex((c) => c.id === node.id);
    if (index >= 0) {
      parent.children.splice(index, 1);
      const objValue = parent.value as Record<string, JsonValue>;
      delete objValue[node.key];
      parent.size = Object.keys(objValue).length;
    }
  }

  deleteNodeRecursive(node, treeState);

  updateArrayPaths(parent, treeState);

  rebuildTreeFromRoot(treeState);

  return { success: true, message: `Deleted: ${deletedPath}`, deletedPath };
}

function collectAllChildren(node: TreeNode, treeState: TreeState): TreeNode[] {
  const result: TreeNode[] = [];

  function traverse(n: TreeNode) {
    result.push({ ...n });
    for (const child of n.children) {
      traverse(child);
    }
  }

  traverse(node);
  return result;
}

function deleteNodeRecursive(node: TreeNode, treeState: TreeState): void {
  for (const child of node.children) {
    deleteNodeRecursive(child, treeState);
  }
  treeState.nodes.delete(node.id);
}

function updateArrayPaths(parent: TreeNode, treeState: TreeState): void {
  if (parent.type === 'array') {
    for (let i = 0; i < parent.children.length; i++) {
      const child = parent.children[i];
      const oldPath = child.path;
      const newKey = `[${i}]`;
      const parentPath = parent.path;
      const newPath = `${parentPath}[${i}]`;

      child.key = newKey;
      updateChildPaths(child, oldPath, newPath, treeState);
    }
  }
}

function updateChildPaths(
  node: TreeNode,
  oldPrefix: string,
  newPrefix: string,
  treeState: TreeState
): void {
  const oldPath = node.path;
  const newPath = node.path.replace(oldPrefix, newPrefix);
  node.path = newPath;

  for (const child of node.children) {
    updateChildPaths(child, oldPrefix, newPrefix, treeState);
  }
}

export function appendToArray(
  treeState: TreeState,
  parentNodeId: string,
  newValueStr: string,
  undoStack: UndoStack
): { success: boolean; message: string; newNodeId?: string } {
  const parent = treeState.nodes.get(parentNodeId);
  if (!parent) {
    return { success: false, message: 'Parent node not found' };
  }

  if (parent.type !== 'array') {
    return { success: false, message: 'Can only append to arrays' };
  }

  const { value: newValue } = parseValueFromString(newValueStr);
  const oldChildren = [...parent.children];

  const arrValue = parent.value as JsonValue[];
  arrValue.push(newValue);
  parent.size = arrValue.length;

  const newIndex = arrValue.length - 1;
  const newKey = `[${newIndex}]`;
  const newPath = `${parent.path}[${newIndex}]`;

  const newNode = buildTree(
    newValue,
    newKey,
    newPath,
    parent.depth + 1,
    parent.id,
    treeState.nodes
  );

  newNode.isModified = true;
  parent.children.push(newNode);

  const newChildren = [...parent.children];
  const undoEntry = createAppendEntry(parent, newValue, oldChildren, newChildren);
  pushUndoEntry(undoStack, undoEntry);

  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Appended to ${parent.path || '<root>'}: ${formatValueForDisplay(newValue)}`,
    newNodeId: newNode.id,
  };
}

export function addObjectKey(
  treeState: TreeState,
  parentNodeId: string,
  newKey: string,
  newValueStr: string,
  undoStack: UndoStack
): { success: boolean; message: string; newNodeId?: string } {
  const parent = treeState.nodes.get(parentNodeId);
  if (!parent) {
    return { success: false, message: 'Parent node not found' };
  }

  if (parent.type !== 'object') {
    return { success: false, message: 'Can only add keys to objects' };
  }

  const objValue = parent.value as Record<string, JsonValue>;
  if (newKey in objValue) {
    return { success: false, message: `Key '${newKey}' already exists` };
  }

  const { value: newValue } = parseValueFromString(newValueStr);
  const oldChildren = [...parent.children];

  objValue[newKey] = newValue;
  parent.size = Object.keys(objValue).length;

  const newPath = parent.path === '' ? newKey : `${parent.path}.${newKey}`;

  const newNode = buildTree(
    newValue,
    newKey,
    newPath,
    parent.depth + 1,
    parent.id,
    treeState.nodes
  );

  newNode.isModified = true;
  parent.children.push(newNode);

  const newChildren = [...parent.children];
  const undoEntry = createNewKeyEntry(parent, newKey, newValue, oldChildren, newChildren);
  pushUndoEntry(undoStack, undoEntry);

  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Added ${newPath}: ${formatValueForDisplay(newValue)}`,
    newNodeId: newNode.id,
  };
}

export function renameKey(
  treeState: TreeState,
  nodeId: string,
  newKey: string,
  undoStack: UndoStack
): { success: boolean; message: string } {
  const node = treeState.nodes.get(nodeId);
  if (!node) {
    return { success: false, message: 'Node not found' };
  }

  if (!node.parentId) {
    return { success: false, message: 'Cannot rename root node' };
  }

  const parent = treeState.nodes.get(node.parentId);
  if (!parent || parent.type !== 'object') {
    return { success: false, message: 'Can only rename keys in objects' };
  }

  const oldKey = node.key;
  if (oldKey === newKey) {
    return { success: true, message: 'No changes made' };
  }

  const objValue = parent.value as Record<string, JsonValue>;
  if (newKey in objValue) {
    return { success: false, message: `Key '${newKey}' already exists` };
  }

  const undoEntry = createRenameEntry(node, oldKey, newKey);
  pushUndoEntry(undoStack, undoEntry);

  delete objValue[oldKey];
  objValue[newKey] = node.value;

  const oldPath = node.path;
  const oldPrefix = parent.path === '' ? oldKey : `${parent.path}.${oldKey}`;
  const newPrefix = parent.path === '' ? newKey : `${parent.path}.${newKey}`;

  node.key = newKey;
  updateChildPaths(node, oldPrefix, newPrefix, treeState);

  node.isModified = true;
  rebuildTreeFromRoot(treeState);

  return { success: true, message: `Renamed: ${oldPath} -> ${node.path}` };
}

export function rebuildTreeFromRoot(treeState: TreeState): void {
  const root = treeState.nodes.get(treeState.rootId);
  if (!root) return;

  treeState.flatList = flattenTree(root, treeState.nodes);
  treeState.visibleList = [...treeState.flatList];

  if (treeState.selectedIndex >= treeState.visibleList.length) {
    treeState.selectedIndex = Math.max(0, treeState.visibleList.length - 1);
  }
}

export function saveToFile(
  treeState: TreeState,
  filePath: string,
  originalPath: string
): { success: boolean; message: string; isNewFile: boolean } {
  const root = treeState.nodes.get(treeState.rootId);
  if (!root) {
    return { success: false, message: 'No data to save', isNewFile: false };
  }

  const isNewFile = filePath !== originalPath;

  try {
    const jsonStr = JSON.stringify(root.value, null, 2);
    fs.writeFileSync(filePath, jsonStr, 'utf-8');

    for (const node of treeState.nodes.values()) {
      node.isModified = false;
    }

    return {
      success: true,
      message: `Saved to: ${filePath}`,
      isNewFile,
    };
  } catch (error) {
    return {
      success: false,
      message: `Save failed: ${(error as Error).message}`,
      isNewFile: false,
    };
  }
}

export function applyUndoEntry(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  switch (entry.type) {
    case 'edit':
      return applyEditUndo(treeState, entry);
    case 'delete':
      return applyDeleteUndo(treeState, entry);
    case 'append':
      return applyAppendUndo(treeState, entry);
    case 'rename':
      return applyRenameUndo(treeState, entry);
    case 'newKey':
      return applyNewKeyUndo(treeState, entry);
    default:
      return { success: false, message: 'Unknown undo entry type' };
  }
}

export function applyRedoEntry(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  switch (entry.type) {
    case 'edit':
      return applyEditRedo(treeState, entry);
    case 'delete':
      return applyDeleteRedo(treeState, entry);
    case 'append':
      return applyAppendRedo(treeState, entry);
    case 'rename':
      return applyRenameRedo(treeState, entry);
    case 'newKey':
      return applyNewKeyRedo(treeState, entry);
    default:
      return { success: false, message: 'Unknown redo entry type' };
  }
}

function applyEditUndo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  const node = treeState.nodes.get(entry.nodeId);
  if (!node) {
    return { success: false, message: 'Node not found for undo' };
  }

  node.value = JSON.parse(JSON.stringify(entry.beforeValue));
  if (entry.beforeType) {
    node.type = entry.beforeType;
  }
  node.size = getValueSize(node.value);
  node.isModified = true;

  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Undo edit: ${entry.path}`,
    focusPath: entry.path,
  };
}

function applyEditRedo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  const node = treeState.nodes.get(entry.nodeId);
  if (!node) {
    return { success: false, message: 'Node not found for redo' };
  }

  node.value = JSON.parse(JSON.stringify(entry.afterValue));
  if (entry.afterType) {
    node.type = entry.afterType;
  }
  node.size = getValueSize(node.value);
  node.isModified = true;

  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Redo edit: ${entry.path}`,
    focusPath: entry.path,
  };
}

function applyDeleteUndo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  const pathParts = entry.path.split('.');
  const key = pathParts[pathParts.length - 1];
  const parentPath = pathParts.slice(0, -1).join('.');

  let parentNode: TreeNode | undefined;
  if (parentPath === '') {
    parentNode = treeState.nodes.get(treeState.rootId);
  } else {
    for (const n of treeState.nodes.values()) {
      if (n.path === parentPath) {
        parentNode = n;
        break;
      }
    }
  }

  if (!parentNode || !entry.beforeChildren || !entry.afterChildren) {
    return { success: false, message: 'Cannot undo delete: parent not found' };
  }

  if (parentNode.type === 'array') {
    const match = key.match(/\[(\d+)\]/);
    if (match) {
      const index = parseInt(match[1], 10);
      const arrValue = parentNode.value as JsonValue[];
      const deletedNode = entry.afterChildren[0];
      arrValue.splice(index, 0, JSON.parse(JSON.stringify(deletedNode.value)));
      parentNode.size = arrValue.length;

      const restoredNodes: TreeNode[] = [];
      for (const childData of entry.afterChildren) {
        const newNode: TreeNode = {
          ...childData,
          id: generateEditId(),
          children: [],
        };
        treeState.nodes.set(newNode.id, newNode);
        restoredNodes.push(newNode);
      }

      linkRestoredNodes(restoredNodes, entry.afterChildren, treeState);

      parentNode.children.splice(index, 0, restoredNodes[0]);
      restoredNodes[0].parentId = parentNode.id;
      updateArrayPaths(parentNode, treeState);
    }
  } else if (parentNode.type === 'object') {
    const objValue = parentNode.value as Record<string, JsonValue>;
    const deletedNode = entry.afterChildren[0];
    objValue[key] = JSON.parse(JSON.stringify(deletedNode.value));
    parentNode.size = Object.keys(objValue).length;

    const restoredNodes: TreeNode[] = [];
    for (const childData of entry.afterChildren) {
      const newNode: TreeNode = {
        ...childData,
        id: generateEditId(),
        children: [],
      };
      treeState.nodes.set(newNode.id, newNode);
      restoredNodes.push(newNode);
    }

    linkRestoredNodes(restoredNodes, entry.afterChildren, treeState);

    parentNode.children.push(restoredNodes[0]);
    restoredNodes[0].parentId = parentNode.id;
  }

  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Undo delete: ${entry.path}`,
    focusPath: entry.path,
  };
}

function linkRestoredNodes(
  restoredNodes: TreeNode[],
  originalData: TreeNode[],
  treeState: TreeState
): void {
  const idMap = new Map<string, string>();
  for (let i = 0; i < restoredNodes.length; i++) {
    idMap.set(originalData[i].id, restoredNodes[i].id);
  }

  for (let i = 0; i < restoredNodes.length; i++) {
    const restored = restoredNodes[i];
    const original = originalData[i];

    if (restored.parentId) {
      const newParentId = idMap.get(restored.parentId);
      if (newParentId) {
        restored.parentId = newParentId;
        const parent = treeState.nodes.get(newParentId);
        if (parent && !parent.children.find((c) => c.id === restored.id)) {
          parent.children.push(restored);
        }
      }
    }

    restored.children = original.children.map((c) => {
      const newChildId = idMap.get(c.id);
      if (newChildId) {
        const child = treeState.nodes.get(newChildId);
        if (child) return child;
      }
      return c;
    });
  }
}

function applyDeleteRedo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  let nodeToDelete: TreeNode | undefined;
  for (const n of treeState.nodes.values()) {
    if (n.path === entry.path) {
      nodeToDelete = n;
      break;
    }
  }

  if (!nodeToDelete) {
    return { success: false, message: 'Node not found for redo delete' };
  }

  return deleteNode(treeState, nodeToDelete.id, {
    entries: [],
    currentIndex: -1,
    maxSize: 200,
  });
}

function applyAppendUndo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  const parent = treeState.nodes.get(entry.nodeId);
  if (!parent || parent.type !== 'array') {
    return { success: false, message: 'Cannot undo append' };
  }

  const arrValue = parent.value as JsonValue[];
  arrValue.pop();
  parent.size = arrValue.length;

  if (parent.children.length > 0) {
    const lastChild = parent.children[parent.children.length - 1];
    deleteNodeRecursive(lastChild, treeState);
    parent.children.pop();
  }

  updateArrayPaths(parent, treeState);
  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Undo append: ${entry.path}`,
    focusPath: entry.path,
  };
}

function applyAppendRedo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  const parent = treeState.nodes.get(entry.nodeId);
  if (!parent || parent.type !== 'array') {
    return { success: false, message: 'Cannot redo append' };
  }

  const newValue = JSON.parse(JSON.stringify(entry.afterValue));
  const arrValue = parent.value as JsonValue[];
  arrValue.push(newValue);
  parent.size = arrValue.length;

  const newIndex = arrValue.length - 1;
  const newKey = `[${newIndex}]`;
  const newPath = `${parent.path}[${newIndex}]`;

  const newNode = buildTree(
    newValue,
    newKey,
    newPath,
    parent.depth + 1,
    parent.id,
    treeState.nodes
  );

  parent.children.push(newNode);
  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Redo append: ${newPath}`,
    focusPath: newPath,
  };
}

function applyRenameUndo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  if (!entry.afterKey || !entry.beforeKey) {
    return { success: false, message: 'Invalid rename undo entry' };
  }

  let node: TreeNode | undefined;
  const newPath = entry.path.replace(
    new RegExp(`${escapeRegex(entry.afterKey)}$`),
    entry.beforeKey
  );

  for (const n of treeState.nodes.values()) {
    if (n.path === entry.path) {
      node = n;
      break;
    }
  }

  if (!node || !node.parentId) {
    return { success: false, message: 'Node not found for rename undo' };
  }

  const parent = treeState.nodes.get(node.parentId);
  if (!parent || parent.type !== 'object') {
    return { success: false, message: 'Invalid parent for rename undo' };
  }

  const objValue = parent.value as Record<string, JsonValue>;
  delete objValue[entry.afterKey];
  objValue[entry.beforeKey] = node.value;

  const oldPrefix = entry.path;
  const newPrefix = newPath;
  node.key = entry.beforeKey;
  updateChildPaths(node, oldPrefix, newPrefix, treeState);

  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Undo rename: ${entry.path} -> ${newPath}`,
    focusPath: newPath,
  };
}

function applyRenameRedo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  if (!entry.beforeKey || !entry.afterKey) {
    return { success: false, message: 'Invalid rename redo entry' };
  }

  let node: TreeNode | undefined;
  for (const n of treeState.nodes.values()) {
    if (n.path === entry.path) {
      node = n;
      break;
    }
  }

  if (!node || !node.parentId) {
    return { success: false, message: 'Node not found for rename redo' };
  }

  const parent = treeState.nodes.get(node.parentId);
  if (!parent || parent.type !== 'object') {
    return { success: false, message: 'Invalid parent for rename redo' };
  }

  const objValue = parent.value as Record<string, JsonValue>;
  delete objValue[entry.beforeKey];
  objValue[entry.afterKey] = node.value;

  const newPath = entry.path.replace(
    new RegExp(`${escapeRegex(entry.beforeKey)}$`),
    entry.afterKey
  );
  const oldPrefix = entry.path;
  const newPrefix = newPath;
  node.key = entry.afterKey;
  updateChildPaths(node, oldPrefix, newPrefix, treeState);

  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Redo rename: ${entry.path} -> ${newPath}`,
    focusPath: newPath,
  };
}

function applyNewKeyUndo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  if (!entry.afterKey) {
    return { success: false, message: 'Invalid new key undo entry' };
  }

  const parent = treeState.nodes.get(entry.nodeId);
  if (!parent || parent.type !== 'object') {
    return { success: false, message: 'Cannot undo new key' };
  }

  const objValue = parent.value as Record<string, JsonValue>;
  delete objValue[entry.afterKey];
  parent.size = Object.keys(objValue).length;

  const childIndex = parent.children.findIndex((c) => c.key === entry.afterKey);
  if (childIndex >= 0) {
    const child = parent.children[childIndex];
    deleteNodeRecursive(child, treeState);
    parent.children.splice(childIndex, 1);
  }

  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Undo new key: ${entry.path}.${entry.afterKey}`,
    focusPath: entry.path,
  };
}

function applyNewKeyRedo(
  treeState: TreeState,
  entry: UndoStackEntry
): { success: boolean; message: string; focusPath?: string } {
  if (!entry.afterKey) {
    return { success: false, message: 'Invalid new key redo entry' };
  }

  const parent = treeState.nodes.get(entry.nodeId);
  if (!parent || parent.type !== 'object') {
    return { success: false, message: 'Cannot redo new key' };
  }

  const newValue = JSON.parse(JSON.stringify(entry.afterValue));
  const objValue = parent.value as Record<string, JsonValue>;
  objValue[entry.afterKey] = newValue;
  parent.size = Object.keys(objValue).length;

  const newPath = parent.path === '' ? entry.afterKey : `${parent.path}.${entry.afterKey}`;
  const newNode = buildTree(
    newValue,
    entry.afterKey,
    newPath,
    parent.depth + 1,
    parent.id,
    treeState.nodes
  );

  parent.children.push(newNode);
  rebuildTreeFromRoot(treeState);

  return {
    success: true,
    message: `Redo new key: ${newPath}`,
    focusPath: newPath,
  };
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function findNodeByPath(treeState: TreeState, path: string): TreeNode | null {
  for (const node of treeState.nodes.values()) {
    if (node.path === path) return node;
  }
  return null;
}

export function selectNodeByPath(treeState: TreeState, path: string, viewportHeight: number): boolean {
  const node = findNodeByPath(treeState, path);
  if (!node) return false;

  const root = treeState.nodes.get(treeState.rootId);
  if (!root) return false;

  function expandToNode(n: TreeNode): void {
    let currentId = n.parentId;
    while (currentId) {
      const p = treeState.nodes.get(currentId);
      if (p) {
        p.isCollapsed = false;
        currentId = p.parentId;
      } else {
        break;
      }
    }
  }

  expandToNode(node);
  rebuildTreeFromRoot(treeState);

  const visible = getVisibleNodes(treeState);
  const visibleIndex = visible.findIndex((n) => n.id === node.id);
  if (visibleIndex >= 0) {
    treeState.selectedIndex = visibleIndex;
    const contentHeight = viewportHeight - 3;
    if (visibleIndex < treeState.scrollOffset) {
      treeState.scrollOffset = visibleIndex;
    } else if (visibleIndex >= treeState.scrollOffset + contentHeight) {
      treeState.scrollOffset = Math.max(0, visibleIndex - contentHeight + 1);
    }
    return true;
  }

  return false;
}

export function checkUnsavedChanges(treeState: TreeState): boolean {
  for (const node of treeState.nodes.values()) {
    if (node.isModified) return true;
  }
  return false;
}

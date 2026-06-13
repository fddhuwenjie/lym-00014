import { UndoStack, UndoStackEntry, TreeNode, JsonValue, NodeType } from './types';

export function createUndoStack(maxSize: number = 200): UndoStack {
  return {
    entries: [],
    currentIndex: -1,
    maxSize,
  };
}

export function pushUndoEntry(
  stack: UndoStack,
  entry: Omit<UndoStackEntry, 'timestamp'>
): void {
  const fullEntry: UndoStackEntry = {
    ...entry,
    timestamp: Date.now(),
  };

  if (stack.currentIndex < stack.entries.length - 1) {
    stack.entries = stack.entries.slice(0, stack.currentIndex + 1);
  }

  stack.entries.push(fullEntry);

  if (stack.entries.length > stack.maxSize) {
    stack.entries = stack.entries.slice(stack.entries.length - stack.maxSize);
  }

  stack.currentIndex = stack.entries.length - 1;
}

export function canUndo(stack: UndoStack): boolean {
  return stack.currentIndex >= 0;
}

export function canRedo(stack: UndoStack): boolean {
  return stack.currentIndex < stack.entries.length - 1;
}

export function getUndoCount(stack: UndoStack): number {
  return stack.currentIndex + 1;
}

export function getRedoCount(stack: UndoStack): number {
  return stack.entries.length - 1 - stack.currentIndex;
}

export function undo(stack: UndoStack): UndoStackEntry | null {
  if (!canUndo(stack)) return null;
  const entry = stack.entries[stack.currentIndex];
  stack.currentIndex--;
  return entry;
}

export function redo(stack: UndoStack): UndoStackEntry | null {
  if (!canRedo(stack)) return null;
  stack.currentIndex++;
  return stack.entries[stack.currentIndex];
}

export function createEditEntry(
  node: TreeNode,
  oldValue: JsonValue,
  newValue: JsonValue,
  oldType?: NodeType,
  newType?: NodeType
): Omit<UndoStackEntry, 'timestamp'> {
  return {
    type: 'edit',
    nodeId: node.id,
    path: node.path,
    beforeValue: JSON.parse(JSON.stringify(oldValue)),
    afterValue: JSON.parse(JSON.stringify(newValue)),
    beforeType: oldType,
    afterType: newType,
  };
}

export function createDeleteEntry(
  node: TreeNode,
  parentChildren: TreeNode[],
  deletedChildren: TreeNode[]
): Omit<UndoStackEntry, 'timestamp'> {
  return {
    type: 'delete',
    nodeId: node.id,
    path: node.path,
    beforeValue: JSON.parse(JSON.stringify(node.value)),
    afterValue: null,
    beforeChildren: JSON.parse(JSON.stringify(parentChildren)),
    afterChildren: JSON.parse(JSON.stringify(deletedChildren)),
  };
}

export function createAppendEntry(
  parentNode: TreeNode,
  newValue: JsonValue,
  oldChildren: TreeNode[],
  newChildren: TreeNode[]
): Omit<UndoStackEntry, 'timestamp'> {
  return {
    type: 'append',
    nodeId: parentNode.id,
    path: parentNode.path,
    beforeValue: JSON.parse(JSON.stringify(parentNode.value)),
    afterValue: JSON.parse(JSON.stringify(newValue)),
    beforeChildren: JSON.parse(JSON.stringify(oldChildren)),
    afterChildren: JSON.parse(JSON.stringify(newChildren)),
  };
}

export function createRenameEntry(
  node: TreeNode,
  oldKey: string,
  newKey: string
): Omit<UndoStackEntry, 'timestamp'> {
  return {
    type: 'rename',
    nodeId: node.id,
    path: node.path,
    beforeValue: JSON.parse(JSON.stringify(node.value)),
    afterValue: JSON.parse(JSON.stringify(node.value)),
    beforeKey: oldKey,
    afterKey: newKey,
  };
}

export function createNewKeyEntry(
  parentNode: TreeNode,
  newKey: string,
  newValue: JsonValue,
  oldChildren: TreeNode[],
  newChildren: TreeNode[]
): Omit<UndoStackEntry, 'timestamp'> {
  return {
    type: 'newKey',
    nodeId: parentNode.id,
    path: parentNode.path,
    beforeValue: JSON.parse(JSON.stringify(parentNode.value)),
    afterValue: JSON.parse(JSON.stringify(newValue)),
    beforeKey: undefined,
    afterKey: newKey,
    beforeChildren: JSON.parse(JSON.stringify(oldChildren)),
    afterChildren: JSON.parse(JSON.stringify(newChildren)),
  };
}

export function clearUndoStack(stack: UndoStack): void {
  stack.entries = [];
  stack.currentIndex = -1;
}

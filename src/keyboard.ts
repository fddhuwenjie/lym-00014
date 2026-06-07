import { TreeState, TreeNode } from './types';
import { getVisibleNodes, flattenTree } from './jsonParser';

export interface KeyHandlerResult {
  handled: boolean;
  statusMessage?: string;
  shouldExit?: boolean;
  toggleStats?: boolean;
  toggleHelp?: boolean;
  toggleFilter?: boolean;
  toggleSearch?: boolean;
  exportNode?: TreeNode;
}

export function handleKeyNavigation(
  key: string,
  treeState: TreeState,
  viewportHeight: number
): KeyHandlerResult {
  const visible = getVisibleNodes(treeState);
  const maxIndex = visible.length - 1;
  let newIndex = treeState.selectedIndex;

  switch (key) {
    case 'j':
    case 'down':
      newIndex = Math.min(treeState.selectedIndex + 1, maxIndex);
      break;
    case 'k':
    case 'up':
      newIndex = Math.max(treeState.selectedIndex - 1, 0);
      break;
    case 'h':
    case 'left': {
      const current = visible[treeState.selectedIndex];
      if (current && current.parentId) {
        const parent = treeState.nodes.get(current.parentId);
        if (parent) {
          expandToNode(treeState, parent);
          const newVisible = getVisibleNodes(treeState);
          newIndex = newVisible.findIndex((n) => n.id === parent.id);
          if (newIndex < 0) newIndex = treeState.selectedIndex;
          return {
            handled: true,
            statusMessage: `Navigated to parent: ${parent.path || '<root>'}`,
          };
        }
      }
      return { handled: true, statusMessage: 'Already at root level' };
    }
    case 'l':
    case 'right':
    case 'return': {
      const current = visible[treeState.selectedIndex];
      if (current && (current.type === 'object' || current.type === 'array')) {
        if (current.isCollapsed) {
          current.isCollapsed = false;
          treeState.flatList = flattenTree(
            treeState.nodes.get(treeState.rootId)!,
            treeState.nodes
          );
          treeState.visibleList = [...treeState.flatList];
          return { handled: true, statusMessage: `Expanded: ${current.path || '<root>'}` };
        } else if (current.children.length > 0) {
          const firstChild = current.children[0];
          const newVisible = getVisibleNodes(treeState);
          newIndex = newVisible.findIndex((n) => n.id === firstChild.id);
          if (newIndex < 0) newIndex = treeState.selectedIndex;
          return {
            handled: true,
            statusMessage: `Navigated to child: ${firstChild.path}`,
          };
        }
      }
      return { handled: true };
    }
    case ' ': {
      const current = visible[treeState.selectedIndex];
      if (current && (current.type === 'object' || current.type === 'array')) {
        current.isCollapsed = !current.isCollapsed;
        treeState.flatList = flattenTree(
          treeState.nodes.get(treeState.rootId)!,
          treeState.nodes
        );
        treeState.visibleList = [...treeState.flatList];
        return {
          handled: true,
          statusMessage: `${current.isCollapsed ? 'Collapsed' : 'Expanded'}: ${
            current.path || '<root>'
          }`,
        };
      }
      return { handled: true };
    }
    case 'g':
      newIndex = 0;
      break;
    case 'G':
      newIndex = maxIndex;
      break;
    case 'ctrl_d':
    case 'pagedown':
      newIndex = Math.min(treeState.selectedIndex + Math.floor(viewportHeight / 2), maxIndex);
      break;
    case 'ctrl_u':
    case 'pageup':
      newIndex = Math.max(treeState.selectedIndex - Math.floor(viewportHeight / 2), 0);
      break;
    case 'z': {
      const current = visible[treeState.selectedIndex];
      if (current) {
        for (const node of treeState.nodes.values()) {
          if (node.type === 'object' || node.type === 'array') {
            node.isCollapsed = node.id !== current.id && node.depth > 0;
          }
        }
        if (current.type === 'object' || current.type === 'array') {
          current.isCollapsed = false;
        }
        expandToNode(treeState, current);
        const newVisible = getVisibleNodes(treeState);
        newIndex = newVisible.findIndex((n) => n.id === current.id);
        if (newIndex < 0) newIndex = 0;
        return { handled: true, statusMessage: 'Folded other branches' };
      }
      return { handled: true };
    }
    case 'Z': {
      for (const node of treeState.nodes.values()) {
        if (node.type === 'object' || node.type === 'array') {
          node.isCollapsed = node.depth > 0;
        }
      }
      treeState.flatList = flattenTree(
        treeState.nodes.get(treeState.rootId)!,
        treeState.nodes
      );
      treeState.visibleList = [...treeState.flatList];
      newIndex = 0;
      return { handled: true, statusMessage: 'Collapsed all' };
    }
    case 'E': {
      for (const node of treeState.nodes.values()) {
        if (node.type === 'object' || node.type === 'array') {
          node.isCollapsed = false;
        }
      }
      treeState.flatList = flattenTree(
        treeState.nodes.get(treeState.rootId)!,
        treeState.nodes
      );
      treeState.visibleList = [...treeState.flatList];
      return { handled: true, statusMessage: 'Expanded all' };
    }
    case 'q':
    case 'escape':
      return { handled: true, shouldExit: true };
    case '?':
      return { handled: true, toggleHelp: true };
    case 's':
    case 'S':
      return { handled: true, toggleStats: true };
    case '/':
      return { handled: true, toggleSearch: true };
    case 'f':
    case 'F':
      return { handled: true, toggleFilter: true };
    case 'e':
    case 'E': {
      const current = visible[treeState.selectedIndex];
      if (current) {
        return { handled: true, exportNode: current, statusMessage: `Exporting: ${current.path || '<root>'}` };
      }
      return { handled: true };
    }
    case 'n': {
      return { handled: true, statusMessage: 'Next search result (use in search mode)' };
    }
    case 'N': {
      return { handled: true, statusMessage: 'Previous search result (use in search mode)' };
    }
    default:
      return { handled: false };
  }

  if (newIndex !== treeState.selectedIndex) {
    treeState.selectedIndex = newIndex;
  }

  updateScrollOffset(treeState, viewportHeight);

  return { handled: true };
}

function expandToNode(treeState: TreeState, node: TreeNode): void {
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

export function updateScrollOffset(treeState: TreeState, viewportHeight: number): void {
  const visible = getVisibleNodes(treeState);
  const contentHeight = viewportHeight - 3;

  if (treeState.selectedIndex < treeState.scrollOffset) {
    treeState.scrollOffset = treeState.selectedIndex;
  } else if (treeState.selectedIndex >= treeState.scrollOffset + contentHeight) {
    treeState.scrollOffset = Math.max(0, treeState.selectedIndex - contentHeight + 1);
  }

  if (visible.length < contentHeight) {
    treeState.scrollOffset = 0;
  }
}

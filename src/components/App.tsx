import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Box, Text, useInput } from 'ink';
import { TreeNodeComponent } from './TreeNode';
import { StatsPanel } from './StatsPanel';
import { HelpPanel } from './HelpPanel';
import { StatusBar } from './StatusBar';
import { SearchBar } from './SearchBar';
import { FilterPanel } from './FilterPanel';
import {
  parseJsonFile,
  getVisibleNodes,
  expandToNode,
  getSubtreeJson,
  flattenTree,
} from '../jsonParser';
import {
  searchByPath,
  clearSearch,
  goToSearchResult,
  applyFilter,
  clearFilter,
  evaluateJsonPath,
} from '../search';
import { handleKeyNavigation, updateScrollOffset } from '../keyboard';
import { exportSubtree, getExportSuggestedName } from '../export';
import {
  TreeState,
  Statistics,
  FilterOptions,
  SearchResult,
  TreeNode as TreeNodeType,
  EditState,
  EditMode,
  UndoStack,
  DiffState,
  SchemaState,
  CommandState,
} from '../types';
import { createUndoStack, undo, redo, canUndo, canRedo, getUndoCount, getRedoCount } from '../undoStack';
import {
  editNodeValue,
  deleteNode,
  appendToArray,
  addObjectKey,
  renameKey,
  saveToFile,
  applyUndoEntry,
  applyRedoEntry,
  selectNodeByPath,
  checkUnsavedChanges,
  rebuildTreeFromRoot,
} from '../jsonEditor';
import {
  loadDiffState,
  applyDiffFilter,
  goToNextDiff,
  goToPrevDiff,
  toggleDiffLayout,
  selectDiffNode,
  getDiffSummary,
} from '../jsonDiff';
import {
  inferSchemaFromTreeState,
  loadSchema,
  exportSchema,
  createSchemaState,
  updateSchemaValidation,
  getSchemaErrorSummary,
} from '../jsonSchema';
import {
  createCommandState,
  startCommandMode,
  cancelCommandMode,
  addToCommandBuffer,
  backspaceCommandBuffer,
  moveCursorLeft,
  moveCursorRight,
  moveCursorHome,
  moveCursorEnd,
  historyPrev,
  historyNext,
  addToHistory,
  parseCommand,
  executeCommand,
  getCommandDisplay,
} from '../commandParser';

interface AppProps {
  filePath: string;
  secondFilePath?: string;
}

function getViewportHeight(): number {
  try {
    return process.stdout.rows || 40;
  } catch {
    return 40;
  }
}

function getInitialValueForEdit(node: TreeNodeType): string {
  const { type, value } = node;
  switch (type) {
    case 'string':
      return `"${value as string}"`;
    case 'number':
      return String(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'null':
      return 'null';
    default:
      return '';
  }
}

export const App: React.FC<AppProps> = ({ filePath, secondFilePath }) => {
  const [viewportHeight, setViewportHeight] = useState(getViewportHeight());

  useEffect(() => {
    const handleResize = () => {
      setViewportHeight(getViewportHeight());
    };
    process.stdout.on('resize', handleResize);
    return () => {
      process.stdout.off('resize', handleResize);
    };
  }, []);

  const parsedData = useMemo(() => {
    console.error(`Loading: ${filePath}...`);
    const start = Date.now();
    const result = parseJsonFile(filePath);
    const duration = Date.now() - start;
    console.error(`Loaded in ${duration}ms - ${result.stats.totalNodes.toLocaleString()} nodes`);
    return result;
  }, [filePath]);

  const [treeState, setTreeState] = useState<TreeState>(parsedData.treeState);
  const [stats] = useState<Statistics>(parsedData.stats);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchIndex, setSearchIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [showStats, setShowStats] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [showExportConfirm, setShowExportConfirm] = useState(false);
  const [exportNode, setExportNode] = useState<any>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const [editState, setEditState] = useState<EditState>({
    mode: 'normal',
    editBuffer: '',
    editNodeId: null,
    editField: 'value',
    hasUnsavedChanges: false,
  });

  const [undoStack] = useState<UndoStack>(() => createUndoStack(200));

  const [diffState, setDiffState] = useState<DiffState | null>(() => {
    if (secondFilePath) {
      const ds = loadDiffState(filePath, secondFilePath);
      return ds;
    }
    return null;
  });

  const [schemaState, setSchemaState] = useState<SchemaState>(() => createSchemaState());

  const [commandState, setCommandState] = useState<CommandState>(() => createCommandState());

  const [currentFilePath, setCurrentFilePath] = useState(filePath);

  const statusTimerRef = useRef<NodeJS.Timeout | null>(null);

  const appStateRef = useRef({
    treeState,
    showSearch,
    showFilter,
    showStats,
    showHelp,
    showExportConfirm,
    exportNode,
    searchResults,
    searchIndex,
    viewportHeight,
    searchQuery,
    editState,
    diffState,
    schemaState,
    commandState,
    showExitConfirm,
    currentFilePath,
  });

  useEffect(() => {
    appStateRef.current = {
      treeState,
      showSearch,
      showFilter,
      showStats,
      showHelp,
      showExportConfirm,
      exportNode,
      searchResults,
      searchIndex,
      viewportHeight,
      searchQuery,
      editState,
      diffState,
      schemaState,
      commandState,
      showExitConfirm,
      currentFilePath,
    };
  }, [
    treeState,
    showSearch,
    showFilter,
    showStats,
    showHelp,
    showExportConfirm,
    exportNode,
    searchResults,
    searchIndex,
    viewportHeight,
    searchQuery,
    editState,
    diffState,
    schemaState,
    commandState,
    showExitConfirm,
    currentFilePath,
  ]);

  const setStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = setTimeout(() => {
      setStatusMessage('');
    }, 3000);
  }, []);

  const updateTree = useCallback(() => {
    setTreeState((prev) => ({ ...prev }));
  }, []);

  const updateEditState = useCallback((updates: Partial<EditState>) => {
    setEditState((prev) => ({ ...prev, ...updates }));
  }, []);

  const updateCommandState = useCallback((updates: Partial<CommandState>) => {
    setCommandState((prev) => ({ ...prev, ...updates }));
  }, []);

  const updateDiffState = useCallback((updates: Partial<DiffState>) => {
    setDiffState((prev) => (prev ? { ...prev, ...updates } : null));
  }, []);

  const updateSchemaState = useCallback((updates: Partial<SchemaState>) => {
    setSchemaState((prev) => ({ ...prev, ...updates }));
  }, []);

  const triggerSchemaValidation = useCallback(() => {
    if (schemaState.enabled && schemaState.schema) {
      updateSchemaValidation(schemaState, treeState);
      setSchemaState({ ...schemaState });
    }
  }, [schemaState, treeState]);

  const visibleNodes = useMemo(() => getVisibleNodes(treeState), [treeState]);
  const selectedNode = visibleNodes[treeState.selectedIndex] || null;
  const contentHeight = Math.max(viewportHeight - 3, 10);

  const visibleWindow = useMemo(() => {
    const start = treeState.scrollOffset;
    const end = Math.min(start + contentHeight, visibleNodes.length);
    return visibleNodes.slice(start, end);
  }, [visibleNodes, treeState.scrollOffset, contentHeight]);

  const diffLeftVisible = useMemo(() => {
    if (!diffState) return [];
    return getVisibleNodes(diffState.leftTreeState);
  }, [diffState]);

  const diffRightVisible = useMemo(() => {
    if (!diffState) return [];
    return getVisibleNodes(diffState.rightTreeState);
  }, [diffState]);

  const enterEditMode = useCallback(
    (mode: EditMode, node: TreeNodeType, field: 'value' | 'key' = 'value') => {
      let buffer = '';
      if (mode === 'insert' && field === 'value') {
        buffer = getInitialValueForEdit(node);
      } else if (mode === 'rename' || field === 'key') {
        buffer = node.key;
      }
      updateEditState({
        mode,
        editBuffer: buffer,
        editNodeId: node.id,
        editField: field,
      });
      setStatus(
        mode === 'insert'
          ? 'EDIT: Enter new value (JSON format), press Enter to confirm, Esc to cancel'
          : mode === 'rename'
          ? 'RENAME: Enter new key name, press Enter to confirm, Esc to cancel'
          : mode === 'append'
          ? 'APPEND: Enter value to append (JSON format), press Enter to confirm, Esc to cancel'
          : 'NEW KEY: Enter "key": value, press Enter to confirm, Esc to cancel'
      );
    },
    [updateEditState, setStatus]
  );

  const handleEditConfirm = useCallback(() => {
    const state = appStateRef.current;
    if (state.editState.mode === 'normal' || !state.editState.editNodeId) return;

    const node = state.treeState.nodes.get(state.editState.editNodeId);
    if (!node) {
      setStatus('Error: Node not found');
      updateEditState({ mode: 'normal', editBuffer: '', editNodeId: null });
      return;
    }

    let result: { success: boolean; message: string; newNodeId?: string };

    switch (state.editState.mode) {
      case 'insert': {
        result = editNodeValue(
          state.treeState,
          state.editState.editNodeId,
          state.editState.editBuffer,
          undoStack
        );
        break;
      }
      case 'append': {
        result = appendToArray(
          state.treeState,
          node.parentId || node.id,
          state.editState.editBuffer,
          undoStack
        );
        break;
      }
      case 'newKey': {
        const buffer = state.editState.editBuffer;
        const colonIndex = buffer.indexOf(':');
        if (colonIndex < 0) {
          setStatus('Error: Format should be "key": value');
          return;
        }
        let key = buffer.slice(0, colonIndex).trim();
        if (key.startsWith('"') && key.endsWith('"')) {
          key = key.slice(1, -1);
        }
        const valueStr = buffer.slice(colonIndex + 1).trim();
        result = addObjectKey(state.treeState, node.id, key, valueStr, undoStack);
        break;
      }
      case 'rename': {
        result = renameKey(
          state.treeState,
          state.editState.editNodeId,
          state.editState.editBuffer,
          undoStack
        );
        break;
      }
      default:
        result = { success: false, message: 'Unknown edit mode' };
    }

    setStatus(result.message);

    if (result.success) {
      updateEditState({
        mode: 'normal',
        editBuffer: '',
        editNodeId: null,
        hasUnsavedChanges: true,
      });
      rebuildTreeFromRoot(state.treeState);
      updateTree();
      triggerSchemaValidation();
    }
  }, [setStatus, updateEditState, updateTree, undoStack, triggerSchemaValidation]);

  const handleEditCancel = useCallback(() => {
    updateEditState({ mode: 'normal', editBuffer: '', editNodeId: null });
    setStatus('Edit cancelled');
  }, [updateEditState, setStatus]);

  const handleDeleteNode = useCallback(() => {
    const state = appStateRef.current;
    const selected = visibleNodes[state.treeState.selectedIndex];
    if (!selected || !selected.parentId) {
      setStatus('Cannot delete root node');
      return;
    }

    const result = deleteNode(state.treeState, selected.id, undoStack);
    setStatus(result.message);

    if (result.success) {
      updateEditState({ hasUnsavedChanges: true });
      updateTree();
      triggerSchemaValidation();
    }
  }, [visibleNodes, setStatus, updateEditState, updateTree, undoStack, triggerSchemaValidation]);

  const handleUndo = useCallback(() => {
    const state = appStateRef.current;
    if (!canUndo(undoStack)) {
      setStatus('Nothing to undo');
      return;
    }

    const entry = undo(undoStack);
    if (!entry) return;

    const result = applyUndoEntry(state.treeState, entry);
    setStatus(result.message);

    if (result.success && result.focusPath) {
      selectNodeByPath(state.treeState, result.focusPath, state.viewportHeight);
    }

    updateEditState({ hasUnsavedChanges: true });
    updateTree();
    triggerSchemaValidation();
  }, [undoStack, setStatus, updateEditState, updateTree, triggerSchemaValidation]);

  const handleRedo = useCallback(() => {
    const state = appStateRef.current;
    if (!canRedo(undoStack)) {
      setStatus('Nothing to redo');
      return;
    }

    const entry = redo(undoStack);
    if (!entry) return;

    const result = applyRedoEntry(state.treeState, entry);
    setStatus(result.message);

    if (result.success && result.focusPath) {
      selectNodeByPath(state.treeState, result.focusPath, state.viewportHeight);
    }

    updateEditState({ hasUnsavedChanges: true });
    updateTree();
    triggerSchemaValidation();
  }, [undoStack, setStatus, updateEditState, updateTree, triggerSchemaValidation]);

  const handleWrite = useCallback(
    (path?: string) => {
      const state = appStateRef.current;
      const targetPath = path || state.currentFilePath;
      const result = saveToFile(state.treeState, targetPath, state.currentFilePath);
      setStatus(result.message);

      if (result.success) {
        if (result.isNewFile) {
          setCurrentFilePath(targetPath);
        }
        updateEditState({ hasUnsavedChanges: false });
      }

      return { success: result.success, message: result.message };
    },
    [setStatus, updateEditState]
  );

  const handleQuit = useCallback(() => {
    const state = appStateRef.current;
    const hasChanges =
      state.editState.hasUnsavedChanges || checkUnsavedChanges(state.treeState);

    if (hasChanges) {
      return { success: false, message: 'Unsaved changes! Use :q! to discard', shouldConfirm: true };
    }

    return { success: true, message: 'Goodbye!', shouldConfirm: false };
  }, []);

  const handleConfirmQuit = useCallback(() => {
    process.exit(0);
  }, []);

  const handleCancelQuit = useCallback(() => {
    setShowExitConfirm(false);
    setStatus('Quit cancelled');
  }, [setStatus]);

  const handleLoadDiff = useCallback(
    (rightPath: string) => {
      const state = appStateRef.current;
      const ds = loadDiffState(state.currentFilePath, rightPath);
      if (!ds) {
        return { success: false, message: `Failed to load diff file: ${rightPath}` };
      }
      setDiffState(ds);
      return { success: true, message: `Diff mode: comparing with ${rightPath}` };
    },
    []
  );

  const handleToggleDiffFilter = useCallback(() => {
    const state = appStateRef.current;
    if (!state.diffState) {
      setStatus('Not in diff mode');
      return;
    }
    const newShowOnlyDiff = !state.diffState.showOnlyDiff;
    applyDiffFilter(state.diffState, newShowOnlyDiff);
    updateDiffState({ showOnlyDiff: newShowOnlyDiff });
    setStatus(newShowOnlyDiff ? 'Showing only differences' : 'Showing all nodes');
  }, [setStatus, updateDiffState]);

  const handleNextDiff = useCallback(() => {
    const state = appStateRef.current;
    if (!state.diffState) {
      setStatus('Not in diff mode');
      return;
    }
    const result = goToNextDiff(state.diffState);
    if (result.success) {
      selectDiffNode(state.diffState.leftTreeState, result.path, state.viewportHeight);
      selectDiffNode(state.diffState.rightTreeState, result.path, state.viewportHeight);
      setStatus(
        `Diff ${result.index + 1}/${state.diffState.diffList.length}: ${result.path}`
      );
      updateTree();
      updateDiffState({});
    }
  }, [setStatus, updateTree, updateDiffState]);

  const handlePrevDiff = useCallback(() => {
    const state = appStateRef.current;
    if (!state.diffState) {
      setStatus('Not in diff mode');
      return;
    }
    const result = goToPrevDiff(state.diffState);
    if (result.success) {
      selectDiffNode(state.diffState.leftTreeState, result.path, state.viewportHeight);
      selectDiffNode(state.diffState.rightTreeState, result.path, state.viewportHeight);
      setStatus(
        `Diff ${result.index + 1}/${state.diffState.diffList.length}: ${result.path}`
      );
      updateTree();
      updateDiffState({});
    }
  }, [setStatus, updateTree, updateDiffState]);

  const handleSchemaInfer = useCallback(() => {
    const state = appStateRef.current;
    const schema = inferSchemaFromTreeState(state.treeState);
    if (!schema) {
      return { success: false, message: 'Failed to infer schema' };
    }
    updateSchemaState({
      schema,
      enabled: true,
      schemaFilePath: null,
    });
    updateSchemaValidation(schemaState, state.treeState);
    return {
      success: true,
      message: `Schema inferred (draft-07). ${schemaState.errors.length} error(s)`,
    };
  }, [schemaState, updateSchemaState]);

  const handleSchemaLoad = useCallback(
    (schemaPath: string) => {
      const state = appStateRef.current;
      const schema = loadSchema(schemaPath);
      if (!schema) {
        return { success: false, message: `Failed to load schema: ${schemaPath}` };
      }
      updateSchemaState({
        schema,
        enabled: true,
        schemaFilePath: schemaPath,
      });
      updateSchemaValidation(schemaState, state.treeState);
      return {
        success: true,
        message: `Schema loaded from ${schemaPath}. ${schemaState.errors.length} error(s)`,
      };
    },
    [schemaState, updateSchemaState]
  );

  const handleSchemaExport = useCallback(
    (outputPath: string) => {
      const state = appStateRef.current;
      if (!state.schemaState.schema) {
        return { success: false, message: 'No schema to export' };
      }
      const success = exportSchema(state.schemaState.schema, outputPath);
      if (success) {
        return { success: true, message: `Schema exported to ${outputPath}` };
      }
      return { success: false, message: `Failed to export schema to ${outputPath}` };
    },
    []
  );

  const handleSchemaToggle = useCallback(
    (enabled: boolean) => {
      const state = appStateRef.current;
      if (enabled && !state.schemaState.schema) {
        return { success: false, message: 'No schema loaded. Use :schema infer first' };
      }
      updateSchemaState({ enabled });
      updateSchemaValidation(schemaState, state.treeState);
      return {
        success: true,
        message: `Schema validation ${enabled ? 'enabled' : 'disabled'}`,
      };
    },
    [schemaState, updateSchemaState]
  );

  const handleCommandSubmit = useCallback(() => {
    const state = appStateRef.current;
    if (state.commandState.mode !== 'colon') return;

    const buffer = state.commandState.buffer;
    addToHistory(state.commandState, buffer);

    const parsed = parseCommand(buffer);
    if (!parsed) {
      cancelCommandMode(state.commandState);
      updateCommandState({});
      return;
    }

    const result = executeCommand(parsed, {
      onWrite: handleWrite,
      onQuit: handleQuit,
      onDiff: handleLoadDiff,
      onSchemaInfer: handleSchemaInfer,
      onSchemaLoad: handleSchemaLoad,
      onSchemaExport: handleSchemaExport,
      onSchemaToggle: handleSchemaToggle,
    });

    setStatus(result.message);
    cancelCommandMode(state.commandState);
    updateCommandState({});

    if (result.shouldExit) {
      setTimeout(() => process.exit(0), 100);
    } else if (result.shouldConfirmExit) {
      setShowExitConfirm(true);
    }

    updateTree();
    updateDiffState({});
    updateSchemaState({});
  }, [
    handleWrite,
    handleQuit,
    handleLoadDiff,
    handleSchemaInfer,
    handleSchemaLoad,
    handleSchemaExport,
    handleSchemaToggle,
    setStatus,
    updateCommandState,
    updateTree,
    updateDiffState,
    updateSchemaState,
  ]);

  const handleSearch = useCallback(
    (query: string) => {
      const state = appStateRef.current;
      if (!query.trim()) {
        clearSearch(state.treeState);
        setSearchResults([]);
        setSearchIndex(0);
        setSearchQuery('');
        updateTree();
        return;
      }

      let results: SearchResult[];
      if (query.startsWith('$') || query.startsWith('.') || query.startsWith('[')) {
        results = evaluateJsonPath(state.treeState, query);
        setStatus(`JSON Path: ${results.length} matches`);
      } else {
        results = searchByPath(state.treeState, query);
        setStatus(`Search: ${results.length} matches for "${query}"`);
      }

      setSearchResults(results);
      setSearchIndex(0);
      setSearchQuery(query);
      updateTree();

      if (results.length > 0) {
        const result = goToSearchResult(state.treeState, results, 0);
        if (result) {
          updateScrollOffset(state.treeState, state.viewportHeight);
          updateTree();
        }
      }
    },
    [updateTree, setStatus]
  );

  const handleNextResult = useCallback(() => {
    const state = appStateRef.current;
    if (state.searchResults.length === 0) return;
    const newIndex = (state.searchIndex + 1) % state.searchResults.length;
    setSearchIndex(newIndex);
    const result = goToSearchResult(state.treeState, state.searchResults, newIndex);
    if (result) {
      updateScrollOffset(state.treeState, state.viewportHeight);
      updateTree();
      setStatus(`Match ${newIndex + 1}/${state.searchResults.length}: ${result.node.path}`);
    }
  }, [updateTree, setStatus]);

  const handlePrevResult = useCallback(() => {
    const state = appStateRef.current;
    if (state.searchResults.length === 0) return;
    const newIndex =
      (state.searchIndex - 1 + state.searchResults.length) % state.searchResults.length;
    setSearchIndex(newIndex);
    const result = goToSearchResult(state.treeState, state.searchResults, newIndex);
    if (result) {
      updateScrollOffset(state.treeState, state.viewportHeight);
      updateTree();
      setStatus(`Match ${newIndex + 1}/${state.searchResults.length}: ${result.node.path}`);
    }
  }, [updateTree, setStatus]);

  const handleCloseSearch = useCallback(() => {
    const state = appStateRef.current;
    setShowSearch(false);
    clearSearch(state.treeState);
    setSearchResults([]);
    setSearchIndex(0);
    setSearchQuery('');
    updateTree();
  }, [updateTree]);

  const handleApplyFilter = useCallback(
    (filter: FilterOptions) => {
      const state = appStateRef.current;
      applyFilter(state.treeState, filter);
      updateTree();
      const filteredCount = getVisibleNodes(state.treeState).length;
      setStatus(`Filter applied: ${filteredCount} visible nodes`);
    },
    [updateTree, setStatus]
  );

  const handleClearFilter = useCallback(() => {
    const state = appStateRef.current;
    clearFilter(state.treeState);
    updateTree();
    setStatus('Filter cleared');
  }, [updateTree, setStatus]);

  const handleConfirmExport = useCallback(() => {
    const state = appStateRef.current;
    if (state.exportNode) {
      const exportedPath = exportSubtree(state.exportNode);
      setStatus(`Exported to: ${exportedPath}`);
      setShowExportConfirm(false);
      setExportNode(null);
    }
  }, [setStatus]);

  const handleCancelExport = useCallback(() => {
    setShowExportConfirm(false);
    setExportNode(null);
  }, []);

  useInput((input, key) => {
    const state = appStateRef.current;

    if (state.showExitConfirm) {
      if (key.return || input === 'y' || input === 'Y') {
        handleConfirmQuit();
      } else if (key.escape || input === 'n' || input === 'N') {
        handleCancelQuit();
      }
      return;
    }

    if (state.showExportConfirm) {
      if (key.return || input === 'y' || input === 'Y') {
        handleConfirmExport();
      } else if (key.escape || input === 'n' || input === 'N') {
        handleCancelExport();
      }
      return;
    }

    if (state.commandState.mode === 'colon') {
      if (key.return) {
        handleCommandSubmit();
      } else if (key.escape) {
        cancelCommandMode(state.commandState);
        updateCommandState({});
        setStatus('Command cancelled');
      } else if (key.backspace || key.delete) {
        backspaceCommandBuffer(state.commandState);
        updateCommandState({});
      } else if (key.leftArrow) {
        moveCursorLeft(state.commandState);
        updateCommandState({});
      } else if (key.rightArrow) {
        moveCursorRight(state.commandState);
        updateCommandState({});
      } else if (key.upArrow) {
        historyPrev(state.commandState);
        updateCommandState({});
      } else if (key.downArrow) {
        historyNext(state.commandState);
        updateCommandState({});
      } else if (key.ctrl && input === 'a') {
        moveCursorHome(state.commandState);
        updateCommandState({});
      } else if (key.ctrl && input === 'e') {
        moveCursorEnd(state.commandState);
        updateCommandState({});
      } else if (input && !key.ctrl) {
        addToCommandBuffer(state.commandState, input);
        updateCommandState({});
      }
      return;
    }

    if (state.editState.mode !== 'normal') {
      if (key.return) {
        handleEditConfirm();
      } else if (key.escape) {
        handleEditCancel();
      } else if (key.backspace || key.delete) {
        updateEditState({
          editBuffer: state.editState.editBuffer.slice(0, -1),
        });
      } else if (input && !key.ctrl) {
        updateEditState({
          editBuffer: state.editState.editBuffer + input,
        });
      }
      return;
    }

    if (state.showSearch || state.showFilter || state.showStats || state.showHelp) {
      if (key.escape) {
        if (state.showSearch) handleCloseSearch();
        if (state.showFilter) setShowFilter(false);
        if (state.showStats) setShowStats(false);
        if (state.showHelp) setShowHelp(false);
      }
      return;
    }

    if (key.ctrl && input === 'r') {
      handleRedo();
      return;
    }

    if (input === ':' && !key.ctrl) {
      startCommandMode(state.commandState);
      updateCommandState({});
      return;
    }

    if (input === 'i') {
      const selected = visibleNodes[state.treeState.selectedIndex];
      if (selected) {
        enterEditMode('insert', selected);
      }
      return;
    }

    if (input === 'a') {
      const selected = visibleNodes[state.treeState.selectedIndex];
      if (selected) {
        const parent = selected.parentId
          ? state.treeState.nodes.get(selected.parentId)
          : null;
        if (parent && parent.type === 'array') {
          enterEditMode('append', selected);
        } else if (selected.type === 'array') {
          enterEditMode('append', selected);
        } else {
          setStatus('Can only append to arrays');
        }
      }
      return;
    }

    if (input === 'o') {
      const selected = visibleNodes[state.treeState.selectedIndex];
      if (selected && selected.type === 'object') {
        enterEditMode('newKey', selected);
      } else if (selected && selected.parentId) {
        const parent = state.treeState.nodes.get(selected.parentId);
        if (parent && parent.type === 'object') {
          enterEditMode('newKey', parent);
        } else {
          setStatus('Can only add keys to objects');
        }
      } else {
        setStatus('Can only add keys to objects');
      }
      return;
    }

    if (input === 'd') {
      if (state.commandState.mode === 'none' && state.editState.mode === 'normal') {
        if ((state as any)._deletePressed) {
          handleDeleteNode();
          (state as any)._deletePressed = false;
        } else {
          (state as any)._deletePressed = true;
          setTimeout(() => {
            (state as any)._deletePressed = false;
          }, 1000);
          setStatus('Press d again to delete current node');
          return;
        }
      }
      return;
    }

    if (input === 'r') {
      const selected = visibleNodes[state.treeState.selectedIndex];
      if (selected && selected.parentId) {
        const parent = state.treeState.nodes.get(selected.parentId);
        if (parent && parent.type === 'object') {
          enterEditMode('rename', selected, 'key');
        } else {
          setStatus('Can only rename keys in objects');
        }
      } else {
        setStatus('Cannot rename root node');
      }
      return;
    }

    if (input === 'u') {
      handleUndo();
      return;
    }

    if (input === 'D') {
      handleToggleDiffFilter();
      return;
    }

    if (input === ']' && key.shift) {
    } else if (input === ']') {
      handleNextDiff();
      return;
    }

    if (input === '[' && key.shift) {
    } else if (input === '[') {
      handlePrevDiff();
      return;
    }

    if (state.diffState && (input === ']c' || input === ']')) {
      handleNextDiff();
      return;
    }
    if (state.diffState && (input === '[c' || input === '[')) {
      handlePrevDiff();
      return;
    }

    let keyName = '';
    if (key.return) keyName = 'return';
    else if (key.escape) keyName = 'escape';
    else if (key.upArrow) keyName = 'up';
    else if (key.downArrow) keyName = 'down';
    else if (key.leftArrow) keyName = 'left';
    else if (key.rightArrow) keyName = 'right';
    else if (key.pageUp) keyName = 'pageup';
    else if (key.pageDown) keyName = 'pagedown';
    else if (key.ctrl && input === 'd') keyName = 'ctrl_d';
    else if (key.ctrl && input === 'u') keyName = 'ctrl_u';
    else if (key.ctrl && input === 'n') {
      handleNextResult();
      return;
    } else if (key.ctrl && input === 'p') {
      handlePrevResult();
      return;
    } else keyName = input;

    const result = handleKeyNavigation(keyName, state.treeState, state.viewportHeight);

    if (result.handled) {
      if (result.statusMessage) {
        setStatus(result.statusMessage);
      }
      if (result.shouldExit) {
        const quitResult = handleQuit();
        if (quitResult.shouldConfirm) {
          setShowExitConfirm(true);
        } else {
          process.exit(0);
        }
      }
      if (result.toggleStats) {
        setShowStats((s) => !s);
      }
      if (result.toggleHelp) {
        setShowHelp((s) => !s);
      }
      if (result.toggleSearch) {
        setShowSearch(true);
      }
      if (result.toggleFilter) {
        setShowFilter(true);
      }
      if (result.exportNode) {
        setExportNode(result.exportNode);
        setShowExportConfirm(true);
      }
      updateTree();
      return;
    }

    if (input === 'n' && state.searchResults.length > 0) {
      handleNextResult();
    }
    if (input === 'N' && state.searchResults.length > 0) {
      handlePrevResult();
    }
  });

  const renderScrollIndicator = () => {
    if (visibleNodes.length <= contentHeight) return null;

    const total = visibleNodes.length;
    const start = treeState.scrollOffset;
    const percent = Math.round(((start + 1) / total) * 100);

    return (
      <Text color="gray">
        {' '}{percent}%
      </Text>
    );
  };

  const renderDiffPanel = (
    treeState: TreeState,
    title: string,
    filePath: string,
    side: 'left' | 'right'
  ) => {
    const visible = getVisibleNodes(treeState);
    const contentH = Math.max(Math.floor((viewportHeight - 4) / 2), 5);
    const scrollOffset = treeState.scrollOffset;
    const visibleWindow = visible.slice(
      scrollOffset,
      Math.min(scrollOffset + contentH, visible.length)
    );

    return (
      <Box flexDirection="column" flexGrow={1} width="50%">
        <Box paddingLeft={1} paddingRight={1}>
          <Text bold color={side === 'left' ? 'cyan' : 'magenta'}>
            {side === 'left' ? '◀ ' : '▶ '}{title}
          </Text>
          <Text color="gray">  {filePath}</Text>
        </Box>
        <Box flexDirection="column" height={contentH} paddingLeft={1}>
          {visibleWindow.map((node, i) => (
            <TreeNodeComponent
              key={node.id}
              node={node}
              isSelected={scrollOffset + i === treeState.selectedIndex}
              showLineNumbers={true}
              lineNumber={scrollOffset + i + 1}
              side={side}
            />
          ))}
        </Box>
      </Box>
    );
  };

  const commandDisplay = getCommandDisplay(commandState);

  return (
    <Box flexDirection="column" height={viewportHeight}>
      <Box flexDirection="column" flexGrow={1}>
        {showStats ? (
          <StatsPanel stats={stats} fileName={filePath} />
        ) : showHelp ? (
          <HelpPanel />
        ) : showFilter ? (
          <FilterPanel
            isVisible={showFilter}
            onApply={handleApplyFilter}
            onClear={handleClearFilter}
            onClose={() => setShowFilter(false)}
          />
        ) : diffState && diffState.enabled ? (
          <Box flexDirection="row" flexGrow={1}>
            {renderDiffPanel(diffState.leftTreeState, 'ORIGINAL', diffState.leftFilePath, 'left')}
            <Box width={1}>
              <Text backgroundColor="gray"> </Text>
            </Box>
            {renderDiffPanel(diffState.rightTreeState, 'MODIFIED', diffState.rightFilePath, 'right')}
          </Box>
        ) : (
          <Box flexDirection="column" flexGrow={1}>
            {visibleWindow.map((node, i) => (
              <TreeNodeComponent
                key={node.id}
                node={node}
                isSelected={treeState.scrollOffset + i === treeState.selectedIndex}
                showLineNumbers={true}
                lineNumber={treeState.scrollOffset + i + 1}
              />
            ))}
            {renderScrollIndicator()}
          </Box>
        )}
      </Box>

      {showSearch ? (
        <SearchBar
          isVisible={showSearch}
          onSearch={handleSearch}
          onClose={handleCloseSearch}
          onNext={handleNextResult}
          onPrev={handlePrevResult}
        />
      ) : null}

      {editState.mode !== 'normal' && editState.editNodeId ? (
        <Box paddingLeft={1} paddingRight={1} borderStyle="single" borderColor="yellow">
          <Text color="yellow" bold>
            {editState.mode.toUpperCase()}:{' '}
          </Text>
          <Text>{editState.editBuffer}</Text>
          <Text color="gray">
            {' '}
            [Enter] Confirm [Esc] Cancel
          </Text>
        </Box>
      ) : null}

      {commandState.mode === 'colon' ? (
        <Box paddingLeft={1} paddingRight={1}>
          <Text color="cyan">{commandDisplay}</Text>
        </Box>
      ) : null}

      <StatusBar
        selectedNode={selectedNode}
        visibleCount={visibleNodes.length}
        totalCount={treeState.nodes.size}
        selectedIndex={treeState.selectedIndex}
        statusMessage={statusMessage}
        searchQuery={searchQuery}
        searchResultsCount={searchResults.length}
        searchIndex={searchIndex}
        undoCount={getUndoCount(undoStack)}
        redoCount={getRedoCount(undoStack)}
        hasUnsavedChanges={editState.hasUnsavedChanges || checkUnsavedChanges(treeState)}
        diffState={diffState}
        schemaState={schemaState}
        diffSummary={diffState ? getDiffSummary(diffState) : null}
        schemaSummary={getSchemaErrorSummary(schemaState)}
      />

      {showExportConfirm && exportNode ? (
        <Box
          borderStyle="round"
          borderColor="yellow"
          paddingLeft={1}
          paddingRight={1}
          paddingTop={1}
          paddingBottom={1}
          flexDirection="column"
        >
          <Text bold color="yellow">
            📁 Export Subtree
          </Text>
          <Text>
            Path: <Text color="cyan">{exportNode.path || '<root>'}</Text>
          </Text>
          <Text>
            Suggested: <Text color="gray">{getExportSuggestedName(exportNode)}</Text>
          </Text>
          <Text> </Text>
          <Text>
            <Text color="green">[Y]</Text> Confirm export  <Text color="red">[N]</Text> Cancel
          </Text>
        </Box>
      ) : null}

      {showExitConfirm ? (
        <Box
          borderStyle="round"
          borderColor="red"
          paddingLeft={1}
          paddingRight={1}
          paddingTop={1}
          paddingBottom={1}
          flexDirection="column"
        >
          <Text bold color="red">
            ⚠️  Unsaved Changes
          </Text>
          <Text>You have unsaved changes. Are you sure you want to quit?</Text>
          <Text> </Text>
          <Text>
            <Text color="green">[Y]</Text> Quit and discard  <Text color="red">[N]</Text> Cancel
          </Text>
        </Box>
      ) : null}
    </Box>
  );
};

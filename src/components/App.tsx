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
import { TreeState, Statistics, FilterOptions, SearchResult } from '../types';

interface AppProps {
  filePath: string;
}

function getViewportHeight(): number {
  try {
    return process.stdout.rows || 40;
  } catch {
    return 40;
  }
}

export const App: React.FC<AppProps> = ({ filePath }) => {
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
    };
  }, [treeState, showSearch, showFilter, showStats, showHelp, showExportConfirm, exportNode, searchResults, searchIndex, viewportHeight, searchQuery]);

  const setStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = setTimeout(() => {
      setStatusMessage('');
    }, 3000);
  }, []);

  const visibleNodes = useMemo(() => getVisibleNodes(treeState), [treeState]);
  const selectedNode = visibleNodes[treeState.selectedIndex] || null;
  const contentHeight = Math.max(viewportHeight - 3, 10);

  const visibleWindow = useMemo(() => {
    const start = treeState.scrollOffset;
    const end = Math.min(start + contentHeight, visibleNodes.length);
    return visibleNodes.slice(start, end);
  }, [visibleNodes, treeState.scrollOffset, contentHeight]);

  const updateTree = useCallback(() => {
    setTreeState((prev) => ({ ...prev }));
  }, []);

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
    const newIndex = (state.searchIndex - 1 + state.searchResults.length) % state.searchResults.length;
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

    if (state.showExportConfirm) {
      if (key.return || input === 'y' || input === 'Y') {
        handleConfirmExport();
      } else if (key.escape || input === 'n' || input === 'N') {
        handleCancelExport();
      }
      return;
    }

    if (state.showSearch || state.showFilter || state.showStats || state.showHelp) {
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
        process.exit(0);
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

      <StatusBar
        selectedNode={selectedNode}
        visibleCount={visibleNodes.length}
        totalCount={treeState.nodes.size}
        selectedIndex={treeState.selectedIndex}
        statusMessage={statusMessage}
        searchQuery={searchQuery}
        searchResultsCount={searchResults.length}
        searchIndex={searchIndex}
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
    </Box>
  );
};

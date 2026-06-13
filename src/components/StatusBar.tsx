import React from 'react';
import { Box, Text } from 'ink';
import { TreeNode, DiffState, SchemaState } from '../types';

interface StatusBarProps {
  selectedNode: TreeNode | null;
  visibleCount: number;
  totalCount: number;
  selectedIndex: number;
  statusMessage: string;
  searchQuery: string;
  searchResultsCount: number;
  searchIndex: number;
  undoCount: number;
  redoCount: number;
  hasUnsavedChanges: boolean;
  diffState: DiffState | null;
  schemaState: SchemaState;
  diffSummary: string | null;
  schemaSummary: string;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  selectedNode,
  visibleCount,
  totalCount,
  selectedIndex,
  statusMessage,
  searchQuery,
  searchResultsCount,
  searchIndex,
  undoCount,
  redoCount,
  hasUnsavedChanges,
  diffState,
  schemaState,
  diffSummary,
  schemaSummary,
}) => {
  const path = selectedNode?.path || '<root>';
  const type = selectedNode?.type || '';
  const size = selectedNode?.size || 0;

  let rightText = '';
  if (searchQuery) {
    rightText = `Search: "${searchQuery}" [${searchIndex + 1}/${searchResultsCount}]`;
  } else {
    rightText = `${selectedIndex + 1}/${visibleCount} visible (${totalCount} total)`;
  }

  const unsavedIndicator = hasUnsavedChanges ? (
    <Text color="red" bold> [UNSAVED]</Text>
  ) : null;

  const undoRedoIndicator = (
    <Text color="gray">
      {' '}
      undo: <Text color={undoCount > 0 ? 'green' : 'gray'}>{undoCount}</Text>
      {' / '}
      redo: <Text color={redoCount > 0 ? 'green' : 'gray'}>{redoCount}</Text>
    </Text>
  );

  const schemaIndicator = schemaState.enabled ? (
    <Text>
      {' '}
      schema:{' '}
      <Text color={schemaState.errors.length > 0 ? 'red' : 'green'}>
        {schemaState.errors.length > 0
          ? `${schemaState.errors.length} error(s)`
          : 'OK'}
      </Text>
    </Text>
  ) : null;

  const diffIndicator = diffState && diffState.enabled ? (
    <Text>
      {' '}
      diff:{' '}
      <Text color="yellow">
        {diffState.stats.added}+ {diffState.stats.removed}- {diffState.stats.changed}~
      </Text>
    </Text>
  ) : null;

  return (
    <Box
      flexDirection="column"
      paddingLeft={1}
      paddingRight={1}
    >
      <Box justifyContent="space-between">
        <Box>
          <Text>
            <Text color="cyan" bold>{path}</Text>
            {unsavedIndicator}
            <Text color="gray">  </Text>
            <Text color="yellow">type:</Text>
            <Text> {type}</Text>
            {type === 'object' || type === 'array' ? (
              <>
                <Text color="gray">  </Text>
                <Text color="magenta">size:</Text>
                <Text> {size}</Text>
              </>
            ) : null}
            {undoRedoIndicator}
            {diffIndicator}
            {schemaIndicator}
          </Text>
        </Box>
        <Text color="gray">{rightText}</Text>
      </Box>
      {statusMessage ? (
        <Box>
          <Text color="greenBright">{statusMessage}</Text>
        </Box>
      ) : null}
      {diffSummary && diffState && diffState.enabled ? (
        <Box>
          <Text color="yellow">📊 {diffSummary}</Text>
        </Box>
      ) : null}
      {schemaState.enabled && schemaState.errors.length > 0 ? (
        <Box>
          <Text color="red">
            ⚠️  {schemaSummary}
          </Text>
        </Box>
      ) : null}
      {schemaState.enabled && schemaState.errors.length > 0 && schemaState.errors[0] ? (
        <Box>
          <Text color="red">
            {'  '}{schemaState.errors[0].path}: {schemaState.errors[0].message}
          </Text>
        </Box>
      ) : null}
    </Box>
  );
};

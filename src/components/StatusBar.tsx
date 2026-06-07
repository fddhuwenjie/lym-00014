import React from 'react';
import { Box, Text } from 'ink';
import { TreeNode } from '../types';

interface StatusBarProps {
  selectedNode: TreeNode | null;
  visibleCount: number;
  totalCount: number;
  selectedIndex: number;
  statusMessage: string;
  searchQuery: string;
  searchResultsCount: number;
  searchIndex: number;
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

  return (
    <Box
      flexDirection="column"
      paddingLeft={1}
      paddingRight={1}
    >
      <Box justifyContent="space-between">
        <Text>
          <Text color="cyan" bold>{path}</Text>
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
        </Text>
        <Text color="gray">{rightText}</Text>
      </Box>
      {statusMessage ? (
        <Box>
          <Text color="greenBright">{statusMessage}</Text>
        </Box>
      ) : null}
    </Box>
  );
};

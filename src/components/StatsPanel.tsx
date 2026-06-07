import React from 'react';
import { Box, Text } from 'ink';
import chalk from 'chalk';
import { Statistics } from '../types';

interface StatsPanelProps {
  stats: Statistics;
  fileName: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const StatsPanel: React.FC<StatsPanelProps> = ({ stats, fileName }) => {
  const { typeCounts } = stats;

  return (
    <Box
      flexDirection="column"
      padding={1}
      borderStyle="round"
      borderColor="cyan"
    >
      <Text bold color="cyan">
        📊 JSON Statistics
      </Text>
      <Text> </Text>
      <Text>
        <Text color="gray">File: </Text>
        <Text bold>{fileName}</Text>
      </Text>
      <Text>
        <Text color="gray">Size: </Text>
        <Text>{formatBytes(stats.fileSize)}</Text>
      </Text>
      <Text>
        <Text color="gray">Total Nodes: </Text>
        <Text bold>{stats.totalNodes.toLocaleString()}</Text>
      </Text>
      <Text>
        <Text color="gray">Max Depth: </Text>
        <Text bold>{stats.maxDepth}</Text>
      </Text>
      <Text>
        <Text color="gray">Max Array Length: </Text>
        <Text bold>{stats.maxArrayLength.toLocaleString()}</Text>
      </Text>
      <Text>
        <Text color="gray">Max Object Keys: </Text>
        <Text bold>{stats.maxObjectKeys.toLocaleString()}</Text>
      </Text>
      <Text> </Text>
      <Text bold color="yellow">Type Distribution:</Text>
      <Text>
        <Text color="magenta">  object:  </Text>
        <Text>{typeCounts.object.toLocaleString()}</Text>
      </Text>
      <Text>
        <Text color="cyan">  array:   </Text>
        <Text>{typeCounts.array.toLocaleString()}</Text>
      </Text>
      <Text>
        <Text color="green">  string:  </Text>
        <Text>{typeCounts.string.toLocaleString()}</Text>
      </Text>
      <Text>
        <Text color="yellow">  number:  </Text>
        <Text>{typeCounts.number.toLocaleString()}</Text>
      </Text>
      <Text>
        <Text color="blue">  boolean: </Text>
        <Text>{typeCounts.boolean.toLocaleString()}</Text>
      </Text>
      <Text>
        <Text color="gray">  null:    </Text>
        <Text>{typeCounts.null.toLocaleString()}</Text>
      </Text>
      <Text> </Text>
      <Text dimColor>Press 's' to close</Text>
    </Box>
  );
};

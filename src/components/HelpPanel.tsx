import React from 'react';
import { Box, Text } from 'ink';

interface HelpPanelProps {}

export const HelpPanel: React.FC<HelpPanelProps> = () => {
  return (
    <Box
      flexDirection="column"
      padding={1}
      borderStyle="round"
      borderColor="yellow"
    >
      <Text bold color="yellow">
        ⌨️  Keyboard Shortcuts
      </Text>
      <Text> </Text>
      <Text bold color="green">Navigation:</Text>
      <Text>  <Text color="cyan">j / ↓</Text>     Move down</Text>
      <Text>  <Text color="cyan">k / ↑</Text>     Move up</Text>
      <Text>  <Text color="cyan">h / ←</Text>     Go to parent</Text>
      <Text>  <Text color="cyan">l / → / Enter</Text>  Expand / Go to child</Text>
      <Text>  <Text color="cyan">Space</Text>    Toggle collapse</Text>
      <Text>  <Text color="cyan">g</Text>        Go to top</Text>
      <Text>  <Text color="cyan">G</Text>        Go to bottom</Text>
      <Text>  <Text color="cyan">Ctrl+d / PgDn</Text>  Page down</Text>
      <Text>  <Text color="cyan">Ctrl+u / PgUp</Text>  Page up</Text>
      <Text> </Text>
      <Text bold color="green">Tree Operations:</Text>
      <Text>  <Text color="cyan">z</Text>        Fold other branches</Text>
      <Text>  <Text color="cyan">Z</Text>        Collapse all</Text>
      <Text>  <Text color="cyan">E</Text>        Expand all</Text>
      <Text> </Text>
      <Text bold color="green">Search & Filter:</Text>
      <Text>  <Text color="cyan">/</Text>        Search mode</Text>
      <Text>  <Text color="cyan">f / F</Text>    Filter mode</Text>
      <Text>  <Text color="cyan">n</Text>        Next search result</Text>
      <Text>  <Text color="cyan">N</Text>        Previous search result</Text>
      <Text> </Text>
      <Text bold color="green">Other:</Text>
      <Text>  <Text color="cyan">s / S</Text>    Toggle statistics</Text>
      <Text>  <Text color="cyan">e / E</Text>    Export current subtree</Text>
      <Text>  <Text color="cyan">?</Text>        Show this help</Text>
      <Text>  <Text color="cyan">q / Esc</Text>  Quit</Text>
      <Text> </Text>
      <Text dimColor>Press '?' to close</Text>
    </Box>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import { Box, Text, useInput } from 'ink';
import chalk from 'chalk';

interface SearchBarProps {
  isVisible: boolean;
  onSearch: (query: string) => void;
  onClose: () => void;
  onNext: () => void;
  onPrev: () => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  isVisible,
  onSearch,
  onClose,
  onNext,
  onPrev,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef('');
  const isVisibleRef = useRef(isVisible);

  useEffect(() => {
    isVisibleRef.current = isVisible;
    if (isVisible) {
      setQuery('');
      inputRef.current = '';
    }
  }, [isVisible]);

  useInput((input, key) => {
    if (!isVisibleRef.current) return;

    if (key.escape) {
      onClose();
      return;
    }

    if (key.return) {
      onSearch(inputRef.current);
      return;
    }

    if (key.backspace || key.delete) {
      inputRef.current = inputRef.current.slice(0, -1);
      setQuery(inputRef.current);
      if (inputRef.current) {
        onSearch(inputRef.current);
      }
      return;
    }

    if (key.ctrl && input === 'n') {
      onNext();
      return;
    }

    if (key.ctrl && input === 'p') {
      onPrev();
      return;
    }

    if (!key.ctrl && !key.meta && input) {
      inputRef.current += input;
      setQuery(inputRef.current);
      onSearch(inputRef.current);
    }
  });

  if (!isVisible) return null;

  return (
    <Box paddingLeft={1} paddingRight={1}>
      <Text>
        <Text color="yellow" bold>/ </Text>
        <Text color="white">{query}</Text>
        <Text color="gray" dimColor>
          {' '}
          (Enter to confirm, Esc to cancel, Ctrl+n/p to navigate)
        </Text>
      </Text>
    </Box>
  );
};

// fix-003: GFM only recognizes a table when the header, the delimiter row, and
// the body rows are contiguous. Authored documents sometimes separate the rows
// with blank lines, which turns the whole table into paragraphs. This helper
// regroups those lines before the markdown is parsed; it never invents a table,
// never merges two complete tables, and leaves every non-table line untouched.

type Fence = { char: string; length: number };

const PIPE_LINE = /^ {0,3}\|/;
const DELIMITER_CELL = /^:?-+:?$/;

const matchOpeningFence = (line: string): Fence | null => {
  const match = /^ {0,3}(`{3,}|~{3,})/.exec(line);

  if (!match) return null;

  return { char: match[1][0], length: match[1].length };
};

const isClosingFence = (line: string, fence: Fence) => {
  const trimmed = line.trimStart();
  const sameCharacter = trimmed.split("").every((character) => character === fence.char || /\s/.test(character));
  const fenceLength = trimmed.length - trimmed.replaceAll(fence.char, "").length;

  return sameCharacter && fenceLength >= fence.length;
};

const isBlank = (line: string) => line.trim() === "";

const isDelimiterRow = (line: string) => {
  if (!PIPE_LINE.test(line)) return false;

  const cells = line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

  return cells.length > 0 && cells.every((cell) => DELIMITER_CELL.test(cell));
};

const nextNonBlankIndex = (lines: string[], from: number) => {
  let index = from;

  while (index < lines.length && isBlank(lines[index])) index += 1;

  return index;
};

export const normalizeMarkdownTables = (content: string): string => {
  if (!content.includes("|")) return content;

  const lineEnding = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);
  const output: string[] = [];
  let fence: Fence | null = null;
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (fence) {
      output.push(line);

      if (isClosingFence(line, fence)) fence = null;

      index += 1;
      continue;
    }

    const openingFence = matchOpeningFence(line);

    if (openingFence) {
      fence = openingFence;
      output.push(line);
      index += 1;
      continue;
    }

    if (!PIPE_LINE.test(line)) {
      output.push(line);
      index += 1;
      continue;
    }

    const delimiterIndex = nextNonBlankIndex(lines, index + 1);

    if (delimiterIndex >= lines.length || !isDelimiterRow(lines[delimiterIndex])) {
      output.push(line);
      index += 1;
      continue;
    }

    // A table region: the header, its delimiter row, then every following pipe
    // line, with the blank lines between those rows dropped.
    output.push(line, lines[delimiterIndex]);
    index = delimiterIndex + 1;

    const pendingBlanks: string[] = [];

    while (index < lines.length) {
      const current = lines[index];

      if (isBlank(current)) {
        pendingBlanks.push(current);
        index += 1;
        continue;
      }

      const startsNewTable = PIPE_LINE.test(current) && isDelimiterRow(lines[nextNonBlankIndex(lines, index + 1)]);

      if (!PIPE_LINE.test(current) || matchOpeningFence(current) || startsNewTable) break;

      // A real body row: the blank lines seen since the previous row belonged
      // to the table and are dropped with them.
      pendingBlanks.length = 0;
      output.push(current);
      index += 1;
    }

    // Blank lines that did not belong to a row separate the table from whatever
    // follows, so they are restored untouched.
    output.push(...pendingBlanks);
  }

  return output.join(lineEnding);
};

# md-doc-markdown-rendering Specification

## Purpose

Defines how markdown doc content is parsed and presented on the public doc page and in the admin doc preview, including GFM table structure, table presentation and overflow behavior, and tolerance for table rows separated by blank lines.

## Requirements

### Requirement: Markdown doc table structure

The system SHALL render a GFM table in markdown doc content as an HTML table with one body row per source row and one cell per source column.

#### Scenario: Valid GFM table renders as a table

- **WHEN** a reader opens a doc whose content contains a contiguous GFM table
- **THEN** the page SHALL render a table element whose rows and cells match the source rows and columns

#### Scenario: Table is rendered in the admin doc preview

- **WHEN** an admin edits a doc whose content contains a GFM table
- **THEN** the admin preview SHALL render that table as a table with the same rows and cells

### Requirement: Markdown doc table presentation

The system SHALL present a rendered markdown table with a visually distinguished header row, visible cell borders, and readable cell padding.

#### Scenario: Header row is distinguished from body rows

- **WHEN** a markdown table is rendered
- **THEN** the header row SHALL be visually distinct from the body rows

#### Scenario: Cells show borders and padding

- **WHEN** a markdown table is rendered
- **THEN** each cell SHALL be separated from its neighbours by a visible border and SHALL have non-zero internal padding

### Requirement: Markdown doc table overflow

The system SHALL keep a wide markdown table inside the article column and let the reader scroll it horizontally with a pointer or the keyboard, without the table overflowing the column.

#### Scenario: Wide table stays inside the article column

- **WHEN** a markdown table is wider than the article column
- **THEN** the table SHALL remain within the column bounds
- **AND** the reader SHALL be able to scroll the table horizontally to reach its last column

#### Scenario: Keyboard reader reaches a wide table's last column

- **WHEN** a keyboard-only reader moves focus to a wide table
- **THEN** the table's scroll region SHALL be focusable
- **AND** the reader SHALL be able to scroll it horizontally to the last column

### Requirement: Markdown doc table row normalization

The system SHALL render a markdown table whose rows are separated by blank lines as a single table, SHALL NOT merge two separate GFM tables that are divided by a blank line, and SHALL leave fenced code blocks byte-identical, including code whose lines look like a table.

#### Scenario: Table rows separated by blank lines render as one table

- **WHEN** a reader opens a doc whose table rows are separated by blank lines
- **THEN** the page SHALL render one table containing all of those rows

#### Scenario: Two adjacent tables stay separate

- **WHEN** a doc contains two complete GFM tables divided by a blank line
- **THEN** the page SHALL render two separate tables

#### Scenario: Non-table markdown is left unchanged

- **WHEN** a doc contains paragraphs, lists, or fenced code blocks, including a fenced block whose lines look like a table
- **THEN** the rendered content SHALL keep that content unchanged

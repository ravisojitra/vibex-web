/**
 * Utility functions for parsing and handling checkboxes in markdown text
 */

export interface CheckboxItem {
  id: string;
  label: string;
  checked: boolean;
  lineIndex: number;
}

export interface CheckboxGroup {
  hasCheckboxes: boolean;
  items: CheckboxItem[];
  text: string;
}

export type ContentSegment =
  | { type: 'text'; content: string }
  | { type: 'checkbox-group'; items: CheckboxItem[]; groupId: string };

/**
 * Detects if the text contains markdown checkboxes
 */
export function hasCheckboxes(text: string): boolean {
  const checkboxRegex = /^[\s-]*\[[\sx]\]/im;
  return checkboxRegex.test(text);
}

/**
 * Parses markdown text and extracts checkbox items
 */
export function parseCheckboxes(text: string): CheckboxGroup {
  const lines = text.split('\n');
  const items: CheckboxItem[] = [];

  // Regex to match markdown checkboxes: - [ ] or - [x]
  const checkboxRegex = /^([\s-]*)\[(\s|x)\]\s*(.+)$/i;

  lines.forEach((line, index) => {
    const match = line.match(checkboxRegex);
    if (match) {
      const [, , checkedChar, label] = match;
      items.push({
        id: `checkbox-${index}`,
        label: label.trim(),
        checked: checkedChar.toLowerCase() === 'x',
        lineIndex: index,
      });
    }
  });

  return {
    hasCheckboxes: items.length > 0,
    items,
    text,
  };
}

/**
 * Parses text into segments of regular text and checkbox groups
 * This allows for inline rendering of checkboxes within the text
 */
export function parseTextWithCheckboxes(text: string): ContentSegment[] {
  const lines = text.split('\n');
  const segments: ContentSegment[] = [];
  const checkboxRegex = /^[\s-]*\[(\s|x)\]\s*(.+)$/i;

  let currentTextLines: string[] = [];
  let currentCheckboxGroup: CheckboxItem[] = [];
  let checkboxGroupIndex = 0;

  const flushTextSegment = () => {
    if (currentTextLines.length > 0) {
      segments.push({
        type: 'text',
        content: currentTextLines.join('\n'),
      });
      currentTextLines = [];
    }
  };

  const flushCheckboxGroup = () => {
    if (currentCheckboxGroup.length > 0) {
      segments.push({
        type: 'checkbox-group',
        items: currentCheckboxGroup,
        groupId: `group-${checkboxGroupIndex++}`,
      });
      currentCheckboxGroup = [];
    }
  };

  lines.forEach((line, lineIndex) => {
    const match = line.match(checkboxRegex);

    if (match) {
      // This line is a checkbox
      flushTextSegment();

      const [, checkedChar, label] = match;
      currentCheckboxGroup.push({
        id: `checkbox-${lineIndex}`,
        label: label.trim(),
        checked: checkedChar.toLowerCase() === 'x',
        lineIndex,
      });
    } else {
      // This line is regular text
      flushCheckboxGroup();
      currentTextLines.push(line);
    }
  });

  // Flush any remaining content
  flushTextSegment();
  flushCheckboxGroup();

  return segments;
}

/**
 * Formats selected checkbox items for submission
 */
export function formatCheckboxSelections(
  items: CheckboxItem[],
  selectedIds: Set<string>
): string {
  const selectedLabels = items
    .filter(item => selectedIds.has(item.id))
    .map(item => item.label);

  if (selectedLabels.length === 0) {
    return "No options selected";
  }

  return `Selected options:\n${selectedLabels.map(label => `- ${label}`).join('\n')}`;
}

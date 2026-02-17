"use client";

import { useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { parseTextWithCheckboxes, type ContentSegment } from "@/lib/checkbox-parser";
import { cn } from "@/lib/utils";
import { Response } from "./response";
import { sanitizeText } from "@/lib/utils";

interface InlineContentWithCheckboxesProps {
  text: string;
  onSubmit: (selectedText: string) => void;
  className?: string;
}

export function InlineContentWithCheckboxes({
  text,
  onSubmit,
  className,
}: InlineContentWithCheckboxesProps) {
  const segments = parseTextWithCheckboxes(text);

  // Collect all checkbox items from all groups
  const allCheckboxItems = useMemo(() => {
    return segments
      .filter((seg): seg is Extract<ContentSegment, { type: 'checkbox-group' }> => seg.type === 'checkbox-group')
      .flatMap(seg => seg.items);
  }, [segments]);

  // Single state for all checkboxes across all groups
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(allCheckboxItems.filter(item => item.checked).map(item => item.id))
  );

  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleCheckboxChange = useCallback((itemId: string, checked: boolean) => {
    setSelectedIds(prev => {
      const newSet = new Set(prev);
      if (checked) {
        newSet.add(itemId);
      } else {
        newSet.delete(itemId);
      }
      return newSet;
    });
  }, []);

  const handleSubmit = useCallback(() => {
    // Format all selected items from all groups
    const selectedItems = allCheckboxItems.filter(item => selectedIds.has(item.id));

    if (selectedItems.length === 0) {
      onSubmit("No options selected");
    } else {
      const formattedText = `Selected options:\n${selectedItems.map(item => `- ${item.label}`).join('\n')}`;
      onSubmit(formattedText);
    }

    setIsSubmitted(true);
  }, [allCheckboxItems, selectedIds, onSubmit]);

  const hasCheckboxes = allCheckboxItems.length > 0;

  return (
    <div className={cn("space-y-0", className)}>
      {segments.map((segment, index) => {
        if (segment.type === 'text') {
          return (
            <div key={`text-${index}`}>
              <Response>{sanitizeText(segment.content)}</Response>
            </div>
          );
        } else {
          return (
            <CheckboxGroupRenderer
              key={segment.groupId}
              segment={segment}
              selectedIds={selectedIds}
              onCheckboxChange={handleCheckboxChange}
              isSubmitted={isSubmitted}
            />
          );
        }
      })}

      {hasCheckboxes && !isSubmitted && (
        <div className="mt-4">
          <Button
            onClick={handleSubmit}
            size="sm"
            disabled={selectedIds.size === 0}
          >
            Submit
          </Button>
        </div>
      )}

      {hasCheckboxes && isSubmitted && (
        <div className="mt-4 text-muted-foreground text-sm">
          ✓ Submitted
        </div>
      )}
    </div>
  );
}

interface CheckboxGroupRendererProps {
  segment: Extract<ContentSegment, { type: 'checkbox-group' }>;
  selectedIds: Set<string>;
  onCheckboxChange: (itemId: string, checked: boolean) => void;
  isSubmitted: boolean;
}

function CheckboxGroupRenderer({
  segment,
  selectedIds,
  onCheckboxChange,
  isSubmitted,
}: CheckboxGroupRendererProps) {
  return (
    <div className="my-3 space-y-1">
      {segment.items.map((item) => (
        <div key={item.id} className="flex items-center space-x-2">
          <Checkbox
            id={item.id}
            checked={selectedIds.has(item.id)}
            onCheckedChange={(checked) => onCheckboxChange(item.id, checked as boolean)}
            disabled={isSubmitted}
          />
          <label
            htmlFor={item.id}
            className={cn(
              "cursor-pointer text-sm font-normal leading-relaxed",
              isSubmitted && "cursor-default opacity-60"
            )}
          >
            {item.label}
          </label>
        </div>
      ))}
    </div>
  );
}

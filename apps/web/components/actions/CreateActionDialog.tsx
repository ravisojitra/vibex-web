"use client";

import { useState, useEffect } from "react";
import { Sparkles, Save, Loader2 } from "lucide-react";
import type { Action, ActionCategory } from "@/types/actions";
import { generateUUID } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { getIconByName } from "./action-icons";

interface CreateActionDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (action: Action) => Promise<Action>;
  editAction?: Action | null;
}

const CATEGORIES: { value: ActionCategory; label: string }[] = [
  { value: "design", label: "Design & UI" },
  { value: "accessibility", label: "Accessibility" },
  { value: "seo", label: "SEO" },
  { value: "content", label: "Content" },
  { value: "i18n", label: "Internationalization" },
  { value: "performance", label: "Performance" },
  { value: "deploy", label: "Deploy & Config" },
];

const ICONS = [
  "star", "sparkles", "zap", "rocket", "hammer", "wrench",
  "palette", "layout", "search", "mail", "database", "plug",
];

export function CreateActionDialog({
  open,
  onClose,
  onSave,
  editAction,
}: CreateActionDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("star");
  const [category, setCategory] = useState<ActionCategory>("custom");
  const [inputHint, setInputHint] = useState("");
  const [inputExamples, setInputExamples] = useState("");
  const [promptTemplate, setPromptTemplate] = useState("{{userInput}}");
  const [isSaving, setIsSaving] = useState(false);

  // Reset form when dialog opens with editAction or fresh
  useEffect(() => {
    if (open) {
      setName(editAction?.name || "");
      setDescription(editAction?.description || "");
      setIcon(editAction?.icon || "star");
      setCategory(editAction?.category || "custom");
      setInputHint(editAction?.inputHint || "");
      setInputExamples(editAction?.inputExamples?.join(", ") || "");
      setPromptTemplate(editAction?.promptTemplate || "{{userInput}}");
      setIsSaving(false);
    }
  }, [open, editAction]);

  const handleSave = async () => {
    if (!name.trim() || !inputHint.trim() || isSaving) return;

    const action: Action = {
      id: editAction?.id || generateUUID(),
      type: "custom",
      name: name.trim(),
      description: description.trim() || `Custom action: ${name.trim()}`,
      icon,
      category,
      keywords: name.toLowerCase().split(" "),
      inputHint: inputHint.trim(),
      inputExamples: inputExamples
        .split(",")
        .map((e) => e.trim())
        .filter(Boolean),
      promptTemplate: promptTemplate.trim() || "{{userInput}}",
      isEditable: true,
    };

    setIsSaving(true);
    try {
      await onSave(action);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles size={18} className="text-brand" />
            {editAction ? "Edit Action" : "Create Custom Action"}
          </DialogTitle>
        </DialogHeader>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto space-y-4 py-2">
          {/* Name */}
          <div className="space-y-1.5">
            <Label htmlFor="action-name">Action Name *</Label>
            <Input
              id="action-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Add analytics tracking"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="action-description">Description</Label>
            <Input
              id="action-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of what this action does"
            />
          </div>

          {/* Icon & Category Row */}
          <div className="grid grid-cols-2 gap-4">
            {/* Icon */}
            <div className="space-y-1.5">
              <Label>Icon</Label>
              <Select value={icon} onValueChange={setIcon}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(() => {
                      const IconComponent = getIconByName(icon);
                      return (
                        <span className="flex items-center gap-2">
                          {IconComponent && <IconComponent size={16} />}
                          {icon}
                        </span>
                      );
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {ICONS.map((i) => {
                    const IconComponent = getIconByName(i);
                    return (
                      <SelectItem key={i} value={i}>
                        <span className="flex items-center gap-2">
                          {IconComponent && <IconComponent size={16} />}
                          {i}
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={(val) => setCategory(val as ActionCategory)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="custom">Custom</SelectItem>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Input Hint */}
          <div className="space-y-1.5">
            <Label htmlFor="input-hint">Input Hint *</Label>
            <Input
              id="input-hint"
              value={inputHint}
              onChange={(e) => setInputHint(e.target.value)}
              placeholder="What should the user provide? e.g., 'Which pages need tracking?'"
            />
            <p className="text-xs text-muted-foreground">
              This hint appears below the input when your action is selected
            </p>
          </div>

          {/* Input Examples */}
          <div className="space-y-1.5">
            <Label htmlFor="input-examples">Examples (comma-separated)</Label>
            <Input
              id="input-examples"
              value={inputExamples}
              onChange={(e) => setInputExamples(e.target.value)}
              placeholder="e.g., Homepage, All pages, Just the checkout flow"
            />
          </div>

          {/* Prompt Template */}
          <div className="space-y-1.5">
            <Label htmlFor="prompt-template">Prompt Template</Label>
            <Textarea
              id="prompt-template"
              value={promptTemplate}
              onChange={(e) => setPromptTemplate(e.target.value)}
              placeholder="Use {{userInput}} where the user's input should appear"
              rows={3}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground">
              Use <code className="bg-muted px-1 rounded">{"{{userInput}}"}</code> as a placeholder for the user's input
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!name.trim() || !inputHint.trim() || isSaving}
            className="gap-1.5"
          >
            {isSaving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Save size={14} />
            )}
            {isSaving ? "Saving..." : editAction ? "Update" : "Create"} Action
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client'

import Editor, { OnMount, DiffEditor } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor/esm/vs/editor/editor.api';
import type { editor } from 'monaco-editor/esm/vs/editor/editor.api';
import { useEffect, useRef, useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { FileIcon, ImageIcon } from 'lucide-react';
import { usePreviewUrl } from '@/stores/preview-store';

// File type categories
const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'svg'];
const UNSUPPORTED_EXTENSIONS = ['pdf', 'ttf', 'otf', 'woff', 'woff2', 'eot', 'mp3', 'mp4', 'wav', 'avi', 'mov', 'zip', 'tar', 'gz', 'rar', '7z', 'exe', 'dll', 'so', 'dylib'];

const getFileExtension = (filename: string): string => {
    return filename.split('.').pop()?.toLowerCase() || '';
};

const isImageFile = (filename: string): boolean => {
    const ext = getFileExtension(filename);
    return IMAGE_EXTENSIONS.includes(ext);
};

const isUnsupportedFile = (filename: string): boolean => {
    const ext = getFileExtension(filename);
    return UNSUPPORTED_EXTENSIONS.includes(ext);
};

// Check if file should be rendered in Monaco editor
const shouldUseMonacoEditor = (filename: string): boolean => {
    return !isImageFile(filename) && !isUnsupportedFile(filename);
};

// Vercel Theme Definition
const vercelTheme: editor.IStandaloneThemeData = {
    base: 'vs-dark',
    inherit: false,
    rules: [
        // Default
        { token: '', foreground: 'eeeeee', background: '000000' },

        // Comments
        { token: 'comment', foreground: 'a0a0a0' },
        { token: 'comment.block', foreground: 'a0a0a0' },
        { token: 'comment.line', foreground: 'a0a0a0' },
        { token: 'comment.block.documentation', foreground: 'a0a0a0' },

        // Strings
        { token: 'string', foreground: '00cb50' },
        { token: 'string.quoted', foreground: '00cb50' },
        { token: 'string.template', foreground: '00cb50' },
        { token: 'string.regexp', foreground: '00cb50' },
        { token: 'string.interpolated', foreground: '00cb50' },

        // Numbers
        { token: 'number', foreground: 'ffffff' },
        { token: 'number.float', foreground: 'ffffff' },
        { token: 'number.hex', foreground: 'ffffff' },
        { token: 'constant.numeric', foreground: 'ffffff' },

        // Constants
        { token: 'constant', foreground: 'ffffff' },
        { token: 'constant.language', foreground: 'ffffff' },
        { token: 'constant.language.boolean', foreground: 'ffffff' },
        { token: 'constant.language.null', foreground: 'ffffff' },
        { token: 'constant.language.undefined', foreground: 'ffffff' },
        { token: 'constant.character', foreground: 'A6B5FF' },
        { token: 'constant.other', foreground: '47a8ff' },

        // Keywords
        { token: 'keyword', foreground: 'ff4d8d' },
        { token: 'keyword.control', foreground: 'ff4d8d' },
        { token: 'keyword.operator', foreground: 'ff4d8d' },
        { token: 'keyword.other', foreground: 'ff4d8d' },

        // Storage/Types
        { token: 'storage', foreground: 'ff4d8d' },
        { token: 'storage.type', foreground: 'ff4d8d' },
        { token: 'storage.modifier', foreground: 'ff4d8d' },

        // Types
        { token: 'type', foreground: 'C473FC' },
        { token: 'type.identifier', foreground: 'C473FC' },
        { token: 'support.type', foreground: '47a8ff' },
        { token: 'support.type.primitive', foreground: '47a8ff' },
        { token: 'entity.name.type', foreground: 'C473FC' },
        { token: 'entity.name.class', foreground: 'C473FC' },

        // Functions
        { token: 'entity.name.function', foreground: 'c473fc' },
        { token: 'support.function', foreground: 'c473fc' },
        { token: 'meta.function-call', foreground: 'c473fc' },

        // Variables
        { token: 'variable', foreground: 'eeeeee' },
        { token: 'variable.parameter', foreground: 'eeeeee' },
        { token: 'variable.other', foreground: 'eeeeee' },
        { token: 'variable.other.readwrite', foreground: 'eeeeee' },
        { token: 'variable.other.object', foreground: '47a8ff' },
        { token: 'variable.other.constant', foreground: '47a8ff' },
        { token: 'variable.language', foreground: 'A6B5FF' },
        { token: 'variable.language.this', foreground: 'A6B5FF' },

        // Tags (HTML/XML/JSX)
        { token: 'tag', foreground: '00cb50' },
        { token: 'tag.id', foreground: '00cb50' },
        { token: 'tag.class', foreground: '00cb50' },
        { token: 'metatag', foreground: '00cb50' },
        { token: 'metatag.html', foreground: '00cb50' },
        { token: 'metatag.xml', foreground: '00cb50' },

        // Tag attributes
        { token: 'attribute.name', foreground: 'c473fc' },
        { token: 'attribute.value', foreground: '00cb50' },

        // JSX/TSX Component
        { token: 'type.identifier.jsx', foreground: '47a8ff' },
        { token: 'type.identifier.tsx', foreground: '47a8ff' },

        // Punctuation
        { token: 'delimiter', foreground: 'eeeeee' },
        { token: 'delimiter.bracket', foreground: 'eeeeee' },
        { token: 'delimiter.parenthesis', foreground: 'eeeeee' },
        { token: 'delimiter.square', foreground: 'eeeeee' },
        { token: 'delimiter.curly', foreground: 'eeeeee' },
        { token: 'delimiter.angle', foreground: 'eeeeee' },

        // Operators
        { token: 'operator', foreground: 'ff4d8d' },

        // Invalid
        { token: 'invalid', foreground: 'ff0000' },

        // Markdown
        { token: 'markup.heading', foreground: 'c473fc', fontStyle: 'bold' },
        { token: 'markup.bold', foreground: 'ff4d8d', fontStyle: 'bold' },
        { token: 'markup.italic', fontStyle: 'italic' },
        { token: 'markup.underline.link', foreground: '00cb50' },
        { token: 'markup.raw', foreground: '00cb50' },
        { token: 'markup.quote', foreground: 'a0a0a0', fontStyle: 'italic' },

        // JSON
        { token: 'string.key.json', foreground: 'ff4d8d' },
        { token: 'string.value.json', foreground: '00cb50' },
        { token: 'number.json', foreground: '47a8ff' },

        // CSS
        { token: 'attribute.name.css', foreground: '47a8ff' },
        { token: 'attribute.value.css', foreground: '47a8ff' },
        { token: 'tag.css', foreground: 'c473fc' },
        { token: 'tag.id.css', foreground: 'c473fc' },
        { token: 'tag.class.css', foreground: 'c473fc' },

        // YAML
        { token: 'tag.yaml', foreground: '47a8ff' },
        { token: 'type.yaml', foreground: 'ff4d8d' },
    ],
    colors: {
        'editor.background': '#000000',
        'editor.foreground': '#eeeeee',
        'editorCursor.foreground': '#eeeeee',
        'editor.selectionBackground': '#1f3e70',
        'editor.selectionHighlightBackground': '#1f3e7050',
        'editor.lineHighlightBackground': '#1a1a1a',
        'editor.lineHighlightBorder': '#1a1a1a',
        'editorLineNumber.foreground': '#a0a0a0',
        'editorLineNumber.activeForeground': '#eeeeee',
        'editorGutter.background': '#000000',
        'editorIndentGuide.background': '#333333',
        'editorIndentGuide.activeBackground': '#555555',
        'editorWhitespace.foreground': '#333333',
        'editorBracketMatch.background': '#1f3e70',
        'editorBracketMatch.border': '#47a8ff',
        'scrollbar.shadow': '#000000',
        'scrollbarSlider.background': '#333333aa',
        'scrollbarSlider.hoverBackground': '#444444aa',
        'scrollbarSlider.activeBackground': '#555555aa',
        'editorWidget.background': '#1a1a1a',
        'editorWidget.border': '#333333',
        'editorSuggestWidget.background': '#1a1a1a',
        'editorSuggestWidget.border': '#333333',
        'editorSuggestWidget.foreground': '#eeeeee',
        'editorSuggestWidget.selectedBackground': '#1f3e70',
        'editorSuggestWidget.highlightForeground': '#47a8ff',
        'editorHoverWidget.background': '#1a1a1a',
        'editorHoverWidget.border': '#333333',
        'list.hoverBackground': '#1a1a1a',
        'list.activeSelectionBackground': '#1f3e70',
        'list.focusBackground': '#1f3e70',
        'focusBorder': '#47a8ff',
        'input.background': '#1a1a1a',
        'input.border': '#333333',
        'input.foreground': '#eeeeee',
        'inputOption.activeBorder': '#47a8ff',
    }
};

// Common editor options
const commonEditorOptions: editor.IStandaloneEditorConstructionOptions = {
    fontFamily: 'Geist Mono',
    fontSize: 12,
    lineHeight: 18,
    minimap: { enabled: false },
    scrollbar: {
        vertical: 'visible',
        horizontal: 'visible',
        verticalScrollbarSize: 12,
        horizontalScrollbarSize: 12,
    },
    padding: { top: 16, bottom: 16 },
    lineNumbers: 'on',
    glyphMargin: false,
    folding: true,
    lineDecorationsWidth: 8,
    renderLineHighlight: 'line',
    wordWrap: 'on',
    suggest: {
        showKeywords: true,
        showSnippets: true,
        showClasses: true,
        showFunctions: true,
        showConstants: true,
        showProperties: true,
        showWords: true,
    },
    quickSuggestions: {
        other: true,
        comments: true,
        strings: true
    },
    acceptSuggestionOnCommitCharacter: true,
    acceptSuggestionOnEnter: 'on',
    inlayHints: {
        enabled: 'on'
    },
    formatOnType: true,
    formatOnPaste: true,
    autoClosingBrackets: 'always',
    autoClosingQuotes: 'always',
    autoIndent: 'full',
    autoSurround: 'languageDefined',
    bracketPairColorization: {
        enabled: true,
    },
    guides: {
        bracketPairs: true,
        indentation: true,
    },
    renderWhitespace: 'selection',
    renderControlCharacters: false,
    automaticLayout: true,
    largeFileOptimizations: true,
    linkedEditing: true,
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: "on",
};

export function MonacoCodeEditor({
    hasAccess,
    editorContent,
    showDiff = false,
    previousContent,
    handleEditorChange,
    selectedFile
}: {
    hasAccess: boolean,
    editorContent: string,
    showDiff: boolean,
    previousContent?: string,
    handleEditorChange: (value: string | undefined) => void,
    selectedFile: { path: string, code: string }
}) {
    const isMobile = useIsMobile();
    const previewUrl = usePreviewUrl();
    const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
    const diffEditorRef = useRef<editor.IStandaloneDiffEditor | null>(null);
    const monacoRef = useRef<typeof Monaco | null>(null);
    const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
    const previousModelRef = useRef<editor.ITextModel | null>(null);
    const modelPathRef = useRef<string | null>(null);
    const initialContentRef = useRef<string>('');
    const isInitialLoadRef = useRef(true);
    const lastFilePathRef = useRef<string | null>(null);

    // Image preview state
    const [imageLoadError, setImageLoadError] = useState(false);
    const prevImageFileRef = useRef<string | null>(null);

    // Reset image error state when file changes
    useEffect(() => {
        if (selectedFile?.path !== prevImageFileRef.current) {
            setImageLoadError(false);
            prevImageFileRef.current = selectedFile?.path || null;
        }
    }, [selectedFile?.path]);

    // Clean up Monaco resources when switching to non-editor files
    useEffect(() => {
        if (!selectedFile?.path) return;

        // If switching to an image/unsupported file, clean up Monaco resources
        if (!shouldUseMonacoEditor(selectedFile.path)) {
            if (previousModelRef.current) {
                previousModelRef.current.dispose();
                previousModelRef.current = null;
            }
            modelPathRef.current = null;
            editorRef.current = null;
            diffEditorRef.current = null;
        }
    }, [selectedFile?.path]);

    // Handle model creation and cleanup to prevent memory leaks
    useEffect(() => {
        if (!monacoRef.current || !selectedFile?.path) return;

        // Skip Monaco operations for image/unsupported files
        if (!shouldUseMonacoEditor(selectedFile.path)) return;

        const monaco = monacoRef.current;
        const currentPath = selectedFile.path;

        // Reset scroll position when switching files
        if (lastFilePathRef.current !== currentPath) {
            isInitialLoadRef.current = true;
            lastFilePathRef.current = currentPath;
        }

        // Only create a new model if the path has changed
        if (modelPathRef.current !== currentPath) {
            // Dispose previous model to prevent memory leaks
            if (previousModelRef.current) {
                previousModelRef.current.dispose();
            }

            // Create a new model with the current file path as URI
            const uri = monaco.Uri.parse(`file:///${currentPath}`);
            const language = getLanguage(getFileName(currentPath));

            if (showDiff && previousContent !== undefined) {
                // Create models for original and modified content
                const originalModel = monaco.editor.createModel(previousContent, language, monaco.Uri.parse(`file:///original/${currentPath}`));
                const modifiedModel = monaco.editor.createModel(editorContent, language, uri);

                // Set the models to the diff editor
                if (diffEditorRef.current) {
                    diffEditorRef.current.setModel({
                        original: originalModel,
                        modified: modifiedModel
                    });
                }

                previousModelRef.current = modifiedModel;
            } else {
                const model = monaco.editor.createModel(editorContent, language, uri);

                // Set the model to the editor
                if (editorRef.current) {
                    editorRef.current.setModel(model);
                    editorRef.current.setScrollPosition({ scrollTop: 0 });
                }

                previousModelRef.current = model;
            }

            modelPathRef.current = currentPath;
            initialContentRef.current = editorContent;
        }

        return () => {
            // No need to dispose here, we'll handle it when switching files
        };
    }, [selectedFile?.path, showDiff, previousContent, editorContent]);

    // Update model content when editorContent changes (streaming updates)
    useEffect(() => {
        if (showDiff) return; // Don't update content in diff mode

        // Skip Monaco operations for image/unsupported files
        if (selectedFile?.path && !shouldUseMonacoEditor(selectedFile.path)) return;

        if (!editorRef.current || !previousModelRef.current) return;

        const editor = editorRef.current;
        const model = editor.getModel();

        if (model) {
            // Get current cursor position and selections
            const selections = editor.getSelections();
            const viewState = editor.saveViewState();

            // Update content without triggering onChange
            const edits = [{
                range: model.getFullModelRange(),
                text: editorContent
            }];

            model.pushEditOperations(selections || [], edits, () => null);

            // Restore cursor position and selections if not auto-scrolling
            if (!shouldAutoScroll && viewState) {
                editor.restoreViewState(viewState);
            } else if (isInitialLoadRef.current) {
                // Scroll to top on initial load of a file
                editor.setScrollPosition({ scrollTop: 0 });
                isInitialLoadRef.current = false;
            }

            // Store initial content for comparison
            if (selectedFile?.path !== modelPathRef.current) {
                initialContentRef.current = editorContent;
            }
        }
    }, [editorContent, shouldAutoScroll, selectedFile?.path, showDiff]);

    // Auto-scroll logic - only for streaming content
    useEffect(() => {
        // Skip Monaco operations for image/unsupported files
        if (selectedFile?.path && !shouldUseMonacoEditor(selectedFile.path)) return;

        if (shouldAutoScroll && selectedFile?.path === modelPathRef.current) {
            const editor = showDiff ? diffEditorRef.current?.getModifiedEditor() : editorRef.current;
            if (editor) {
                const lineCount = editor.getModel()?.getLineCount() || 0;
                editor.revealLine(lineCount, 1);
            }
        }
    }, [editorContent, shouldAutoScroll, showDiff, selectedFile?.path]);

    // Handle editor scroll events
    const handleEditorScroll = (e: Monaco.IScrollEvent) => {
        const editor = showDiff ? diffEditorRef.current?.getModifiedEditor() : editorRef.current;
        if (!editor) return;

        const scrollTop = e.scrollTop;
        const scrollHeight = editor.getScrollHeight();
        const clientHeight = editor.getLayoutInfo().height;

        // Consider user at bottom if within 100px of bottom
        const isAtBottom = scrollHeight - (scrollTop + clientHeight) < 100;
        setShouldAutoScroll(isAtBottom);
    };

    const beforeMount = (monaco: typeof Monaco) => {
        if (!monaco) return

        // Register Vercel theme
        monaco.editor.defineTheme('vercel', vercelTheme);

        // Enable eager model sync for better IntelliSense
        monaco.languages.typescript.javascriptDefaults.setEagerModelSync(true);
        // Set TypeScript configuration
        monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
            target: monaco.languages.typescript.ScriptTarget.ESNext,
            allowNonTsExtensions: true,
            moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
            module: monaco.languages.typescript.ModuleKind.ESNext,
            noEmit: true,
            esModuleInterop: true,
            jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
            jsxFactory: 'React.createElement',
            reactNamespace: "React",
            allowJs: true,
            typeRoots: ["node_modules/@types"],
            strict: true,
            skipLibCheck: true,
            forceConsistentCasingInFileNames: true,
            resolveJsonModule: true,
            isolatedModules: true,
            allowSyntheticDefaultImports: true,
            jsxImportSource: "react",
            types: ["react", "node"],
            jsxFragmentFactory: 'React.Fragment',
        })

        monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
            allowNonTsExtensions: true,
            allowJs: true,
            checkJs: true
        });

        // Add React and Next.js type definitions
        monaco.languages.typescript.typescriptDefaults.addExtraLib(
            `
      declare module "react" {
          export = React;
          export as namespace React;
          namespace React {
              type ReactNode = string | number | boolean | null | undefined | React.ReactElement | React.ReactFragment | React.ReactPortal;
              interface ReactElement<P = any, T extends string | JSXElementConstructor<any> = string | JSXElementConstructor<any>> {
                  type: T;
                  props: P;
                  key: Key | null;
              }
              type ComponentType<P = {}> = ComponentClass<P> | FunctionComponent<P>;
              interface FunctionComponent<P = {}> {
                  (props: P, context?: any): ReactElement<any, any> | null;
                  displayName?: string;
              }
              type JSXElementConstructor<P> = ((props: P) => ReactElement | null) | (new (props: P) => Component<P, any>);
              type Key = string | number;
          }
      }

      declare module "next/font/google" {
          export interface FontOptions {
              weight?: string | number | Array<string | number>;
              style?: string | string[];
              subsets?: string[];
          }

          export function Inter(options: FontOptions): {
              className: string;
              style: { fontFamily: string };
          };
      }

      declare module "@/components/theme-provider" {
          export interface ThemeProviderProps {
              attribute?: string;
              defaultTheme?: string;
              enableSystem?: boolean;
              children?: React.ReactNode;
          }
          export const ThemeProvider: React.FC<ThemeProviderProps>;
      }

      declare module "@/components/mode-toggle" {
          export const ModeToggle: React.FC;
      }
      `,
            'next-types.d.ts'
        )

        // Add common module declarations
        monaco.languages.typescript.typescriptDefaults.addExtraLib(
            `
      declare module "*.css" {
          const content: { [className: string]: string };
          export default content;
      }
      declare module "*.svg" {
          const content: React.FC<React.SVGProps<SVGSVGElement>>;
          export default content;
      }
      declare module "*.png" {
          const content: string;
          export default content;
      }
      declare module "*.jpg" {
          const content: string;
          export default content;
      }
      `,
            'global.d.ts'
        )

        // Configure TypeScript/JavaScript language features
        monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
            noSemanticValidation: false,
            noSyntaxValidation: false,
        })

        monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
            noSemanticValidation: true,
            noSyntaxValidation: true,
            noSuggestionDiagnostics: false,
            diagnosticCodesToIgnore: [8006, 8010]
        });

        // window.MonacoEnvironment = {
        //   getWorkerUrl: (_, label) => {
        //     console.log(label)
        //     const workerPath = `/_next/static/chunks/monaco-editor-workers/${label}.worker.js`;
        //     return workerPath;
        //   }
        // };
        // Add cleanup function
        return () => {
            // Dispose of any existing models to prevent memory leaks
            monaco.editor.getModels().forEach(model => model.dispose());
        };
    }

    const handleDiffEditorDidMount = (editor: editor.IStandaloneDiffEditor, monaco: typeof Monaco) => {
        diffEditorRef.current = editor;
        monacoRef.current = monaco;

        // Add scroll listener to modified editor
        editor.getModifiedEditor().onDidScrollChange(handleEditorScroll);

        // Ensure editor is properly disposed on unmount
        return () => {
            editor.dispose();
        };
    };

    const handleEditorDidMount: OnMount = (editor, monaco) => {
        editorRef.current = editor;
        monacoRef.current = monaco;

        // Add scroll listener
        editor.onDidScrollChange(handleEditorScroll);

        // Disable undo/redo stack when switching files
        editor.createContextKey('isFileGenerating', false);

        // Override default undo/redo behavior
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyZ, () => {
            // Only allow undo if we have actual edits in the current file
            if (editor.hasTextFocus() && (editor?.getModel()?.getAlternativeVersionId() || 0) > 2) {
                editor.trigger('keyboard', 'undo', null);

                // Prevent auto-scrolling to bottom after undo
                setShouldAutoScroll(false);
            }
        });

        // Add custom onChange handler to ensure we detect all changes
        editor.onDidChangeModelContent(() => {
            if (editor.getModel()) {
                const currentValue = editor.getModel()?.getValue();
                handleEditorChange(currentValue);
            }
        });

        // Ensure editor is properly disposed on unmount
        return () => {
            editor.dispose();
        };
    };

    // Get language for syntax highlighting
    const getLanguage = (filename: string) => {
        const extension = filename.split('.').pop()?.toLowerCase() || ''

        const languageMap: Record<string, string> = {
            js: 'javascript',
            jsx: 'javascript',
            ts: 'typescript',
            tsx: 'typescript',
            html: 'html',
            css: 'css',
            json: 'json',
            md: 'markdown',
            py: 'python',
            rb: 'ruby',
            java: 'java',
            c: 'c',
            cpp: 'cpp',
            cs: 'csharp',
            go: 'go',
            php: 'php',
            sql: 'sql',
            yaml: 'yaml',
            yml: 'yaml',
        }

        return languageMap[extension] || 'plaintext'
    }

    // Extract filename from path
    const getFileName = (path: string): string => {
        return path.split('/').pop() || path
    }

    const fileName = getFileName(selectedFile?.path || '');
    const fileExtension = getFileExtension(fileName);

    // Handle image files - display as full-screen image preview
    if (isImageFile(fileName)) {
        // Build the image URL based on content type
        const filePath = selectedFile?.path || '';
        const imagePathForUrl = filePath.startsWith('public/')
            ? filePath.replace('public/', '')
            : filePath;
        const fallbackUrl = previewUrl ? `${previewUrl}/${imagePathForUrl}` : null;

        // Determine the best way to display this image
        let displayUrl: string | null = null;

        if (editorContent && editorContent.trim()) {
            const trimmedContent = editorContent.trim();

            if (trimmedContent.startsWith('data:')) {
                // Already a data URI
                displayUrl = trimmedContent;
            } else if (fileExtension === 'svg') {
                // SVG files - always try to encode as data URI since they're XML text
                // Check for any SVG-like content (might have whitespace, comments, doctype, etc.)
                if (trimmedContent.includes('<svg') || trimmedContent.includes('<?xml') || trimmedContent.includes('<!DOCTYPE svg')) {
                    try {
                        // Use encodeURIComponent for safer encoding of SVG content
                        displayUrl = `data:image/svg+xml,${encodeURIComponent(editorContent)}`;
                    } catch {
                        // If encoding fails, fall back to URL
                        displayUrl = fallbackUrl;
                    }
                } else {
                    // SVG file but content doesn't look like SVG - use fallback URL
                    displayUrl = fallbackUrl;
                }
            } else if (trimmedContent.length > 100 && !trimmedContent.includes('\n') && !trimmedContent.includes(' ') && !trimmedContent.includes('<')) {
                // Looks like raw base64 data (long string, no whitespace, no XML)
                displayUrl = `data:image/${fileExtension === 'ico' ? 'x-icon' : fileExtension};base64,${trimmedContent}`;
            }
        }

        // Fall back to preview URL if no valid content-based URL
        if (!displayUrl) {
            displayUrl = fallbackUrl;
        }

        // SVGs often have no intrinsic size, so we constrain them more
        const isSvg = fileExtension === 'svg';

        return (
            <div className="flex-1 h-full w-full flex items-center justify-center bg-zinc-950 overflow-hidden p-8">
                {displayUrl && !imageLoadError && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                        key={selectedFile?.path} // Force remount on file change
                        src={displayUrl}
                        alt={fileName}
                        className={isSvg
                            ? "max-w-[400px] max-h-[400px] object-contain"
                            : "max-w-full max-h-full object-contain"
                        }
                        onError={() => setImageLoadError(true)}
                        onLoad={() => setImageLoadError(false)}
                    />
                )}
                {(!displayUrl || imageLoadError) && (
                    <div className="flex flex-col items-center gap-4 text-center">
                        <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center">
                            <ImageIcon className="w-8 h-8 text-zinc-400" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-lg font-medium text-zinc-200">{fileName}</h3>
                            <p className="text-sm text-zinc-400">
                                Preview not available for this image
                            </p>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // Handle unsupported files - show message instead of editor
    if (isUnsupportedFile(fileName)) {
        return (
            <div className="flex-1 h-full flex flex-col items-center justify-center bg-card p-8">
                <div className="flex flex-col items-center gap-4 text-center max-w-md">
                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                        <FileIcon className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-lg font-medium">{fileName}</h3>
                        <p className="text-sm text-muted-foreground">
                            This file type ({fileExtension.toUpperCase()}) cannot be displayed in the editor.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return showDiff ? (
        <div className="">
            <DiffEditor
                height="100%"
                language={getLanguage(fileName)}
                theme="vercel"
                original={previousContent}
                modified={editorContent}
                onMount={handleDiffEditorDidMount}
                beforeMount={beforeMount}
                options={{
                    ...commonEditorOptions,
                    readOnly: true,
                    originalEditable: false,
                    renderSideBySide: !isMobile,
                    renderIndicators: true,
                    enableSplitViewResizing: !isMobile,
                    lineNumbers: isMobile ? 'off' : 'on',
                    wordWrap: isMobile ? 'on' : 'off',
                }}
            />
        </div>
    ) : (
        <div className="flex-1 h-full flex bg-card">
            <Editor
                height="100%"
                language={getLanguage(fileName)}
                theme="vercel"
                value={editorContent}
                onChange={handleEditorChange}
                onMount={handleEditorDidMount}
                beforeMount={beforeMount}
                options={{
                    ...commonEditorOptions,
                    readOnly: !selectedFile || !hasAccess,
                }}
            />
        </div>
    );
} 
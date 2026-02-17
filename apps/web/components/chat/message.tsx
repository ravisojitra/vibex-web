"use client";
import type { UseChatHelpers } from "@ai-sdk/react";
import equal from "fast-deep-equal";
import { motion } from "framer-motion";
import { memo, useState } from "react";
import type { Vote, ChatMessage, DesignTemplate } from "@/types/chat";
import { cn, sanitizeText } from "@/lib/utils";
import { useDataStream } from "./data-stream-provider";
import { MessageContent } from "./elements/message";
import { Response } from "./elements/response";
import { SparklesIcon } from "@/constants/icons";
import { MessageEditor } from "./message-editor";
import { MessageReasoning } from "./toolOutput/message-reasoning";
import { PreviewAttachment } from "./preview-attachment";
import { hasCheckboxes } from "@/lib/checkbox-parser";
import { InlineContentWithCheckboxes } from "./elements/inline-content-with-checkboxes";
import { AskUserToolInput } from "./toolOutput/AskUserTool";
import { ReadFileTool } from "./toolOutput/ReadFileTool";
import { EditFileTool } from "./toolOutput/EditFileTool";
import { NpmInstallTool } from "./toolOutput/NpmInstallTool";
import { CreateFileTool } from "./toolOutput/CreateFileTool";
import { DeleteFileTool } from "./toolOutput/DeleteFileTool";
import { GrepSearchTool } from "./toolOutput/GrepSearchTool";
import { GlobSearchTool } from "./toolOutput/GlobSearchTool";
import { CodebaseSearchTool } from "./toolOutput/CodebaseSearchTool";
import { WebSearchTool } from "./toolOutput/WebSearchTool";
import { CurlTool } from "./toolOutput/CurlTool";
import { AskEnvironmentalVariablesTool } from "./toolOutput/AskEnvironmentalVariablesTool";
import { ListDirTool } from "./toolOutput/ListDirTool";
import { DatabaseAgentTool } from "./toolOutput/DatabaseAgentTool";
import { AuthAgentTool } from "./toolOutput/AuthAgentTool";
import { PaymentsAgentTool } from "./toolOutput/PaymentsAgentTool";
import { RequestFulfilledTool } from "./toolOutput/RequestFulfilledTool";
import { PRDDisplayTool } from "./toolOutput/PRDDisplayTool";
import { CreateMultiFileTool } from "./toolOutput/CreateMultiFileTool";
import { ScrapeWebsiteDesignTool } from "./toolOutput/ScrapeWebsiteDesignTool";
import { BoilerplateSelectorTool } from "./toolOutput/BoilerplateSelectorTool";
import { InitializeSandboxTool } from "./toolOutput/InitializeSandboxTool";
import { BashTool } from "./toolOutput/BashTool";
import { GetDesignSystemTool } from "./toolOutput/GetDesignSystemTool";
import { TextShimmer } from "../ui/text-shimmer";

// Memory & Search tools
import { UpdateMemoryTool } from "./toolOutput/UpdateMemoryTool";
import { UseSearchAgentTool } from "./toolOutput/UseSearchAgentTool";

// MCP / Integration tools
import { SearchToolsTool } from "./toolOutput/SearchToolsTool";
import { DynamicMcpTool } from "./toolOutput/DynamicMcpTool";
import { RequestSetupIntegrationTool } from "./toolOutput/RequestSetupIntegrationTool";

// Supabase tools
import { ApplyMigrationTool } from "./toolOutput/ApplyMigrationTool";
import { ToolState } from "@vibex/types/chat";



type ToolPart = ChatMessage["parts"][number] & {
  type: string;
  toolCallId?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  output?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state?: ToolState;
};
type ToolHandlerProps = {
  part: ToolPart;
  chatId: string;
  sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
  isLastMessage: boolean;
  isLoading: boolean;
  addToolOutput: UseChatHelpers<ChatMessage>["addToolOutput"];
};

type ToolHandler = (props: ToolHandlerProps) => React.ReactNode;

// Tool output mapping - add new tools here
const TOOL_OUTPUT_MAP: Record<string, ToolHandler> = {
  "tool-ask_user": ({ part, sendMessage, isLastMessage, isLoading, addToolOutput }) => {
    const { toolCallId, input, output } = part;
    return (
      <AskUserToolInput
        key={toolCallId}
        title={input?.title || ""}
        fields={input?.fields || []}
        sendMessage={sendMessage}
        isLastMessage={isLastMessage}
        isStreaming={isLoading}
        addToolOutput={addToolOutput}
        toolCallId={toolCallId || ''}
        output={output}
      />
    );
  },
  "tool-npm_install": ({ part }) => {
    const { toolCallId, input, output } = part;
    return <NpmInstallTool key={toolCallId} message={output?.message || ""} command={input?.command || ""} isCompleted={!!output} />;
  },
  "tool-read_file": ({ part }) => {
    const { toolCallId, input, output } = part;
    return <ReadFileTool key={toolCallId} filePath={input?.file_path || ""} isCompleted={!!output} />;
  },
  "tool-edit_file": ({ part }) => {
    const { toolCallId, input, output } = part;
    return <EditFileTool key={toolCallId} filePath={input?.path || ""} code={input?.edit || ""} isCompleted={!!output} />;
  },
  "tool-create_file": ({ part }) => {
    const { toolCallId, input, output, state } = part;
    return <CreateFileTool key={toolCallId} filePath={input?.file_path || ""} content={input?.code || ""} isCompleted={!!output} state={state} />;
  },
  "tool-create_multiple_files": ({ part }) => {
    const { toolCallId, input, state } = part;
    return <CreateMultiFileTool key={toolCallId} toolCallId={toolCallId || ''} filePaths={input?.file_paths || []} codes={input?.codes || []} state={state} />;
  },
  "tool-delete_file": ({ part }) => {
    const { toolCallId, input, output } = part;
    return <DeleteFileTool key={toolCallId} filePath={input?.file_path || ""} isCompleted={!!output} />;
  },
  "tool-grep_search": ({ part }) => {
    const { toolCallId, input } = part;
    return <GrepSearchTool key={toolCallId} searchTerm={input?.search_term || ""} fileGlob={input?.file_glob || ""} caseInsensitive={input?.case_insensitive || false} />;
  },
  "tool-glob_search": ({ part }) => {
    const { toolCallId, input, output } = part;
    return <GlobSearchTool key={toolCallId} toolCallId={toolCallId || ""} pattern={input?.glob_pattern || ""} basePath={input?.base_path || ""} files={output?.files || []} />;
  },
  "tool-codebase_search": ({ part }) => {
    const { toolCallId, input } = part;
    return <CodebaseSearchTool key={toolCallId} query={input?.query || ""} />;
  },
  "tool-web_search": ({ part }) => {
    const { toolCallId, input } = part;
    return <WebSearchTool key={toolCallId} url={input?.url || ""} method={input?.method || ""} data={input?.data || ""} headers={input?.headers || ""} />;
  },
  "tool-curl": ({ part }) => {
    const { toolCallId, input } = part;
    return <CurlTool key={toolCallId} url={input?.url || ""} method={input?.method || ""} data={input?.data || ""} headers={input?.headers || ""} />;
  },
  "tool-todo_write": () => {
    // TodoWriteTool is now handled by AggregatedTodoList component
    // Hide individual todo components in messages to avoid duplication
    return null;
  },
  "tool-ask_environmental_variables": ({ part, sendMessage, isLastMessage, isLoading, addToolOutput }) => {
    const { toolCallId, input, output, state } = part;
    return (
      <AskEnvironmentalVariablesTool
        key={toolCallId}
        variableNames={input?.variable_names || []}
        sendMessage={sendMessage || (() => Promise.resolve())}
        isLastMessage={isLastMessage}
        isStreaming={isLoading}
        addToolOutput={addToolOutput}
        toolCallId={toolCallId || ''}
        output={output}
        state={state}
      />
    );
  },
  "tool-list_dir": ({ part }) => {
    const { toolCallId, input, output } = part;
    return (
      <ListDirTool
        key={toolCallId || `list-dir-${input?.relative_workspace_path || ''}`}
        toolCallId={toolCallId || ''}
        relativeWorkspacePath={input?.relative_workspace_path || ""}
        explanation={input?.explanation || ""}
        contents={output?.contents || []}
      />
    );
  },
  "tool-use_database_agent": ({ part }) => {
    const { toolCallId, input, output } = part;
    return <DatabaseAgentTool key={toolCallId} prompt={input?.prompt || ""} isCompleted={!!output} />;
  },
  "tool-use_auth_agent": ({ part }) => {
    const { toolCallId, input, output } = part;
    return (
      <AuthAgentTool
        key={toolCallId}
        prompt={input?.prompt || ""}
        isCompleted={!!output}
      />
    );
  },
  "tool-generate_prd": ({ part, sendMessage, isLastMessage, isLoading }) => {
    const { toolCallId, output } = part;
    return (
      <PRDDisplayTool
        key={toolCallId}
        prd={output?.prd || ""}
        sendMessage={sendMessage}
        isLastMessage={isLastMessage}
        isStreaming={isLoading}
      />
    );
  },
  "tool-scrape_website_design": ({ part, sendMessage }) => {
    const { toolCallId, output, input } = part;
    return (
      <ScrapeWebsiteDesignTool
        key={toolCallId}
        websiteUrl={input?.websiteUrl || output?.websiteUrl || ""}
        designSystem={output?.designSystem as DesignTemplate}
        sendMessage={sendMessage}
      />
    );
  },
  "tool-request_fulfilled": ({ part, ...rest }) => {
    console.log("request completed => ", rest)
    const { toolCallId, output } = part;
    return <RequestFulfilledTool key={toolCallId} summary={output?.summary} />;
  },
  "tool-select_boilerplate": ({ part, sendMessage, isLastMessage }) => {
    const { toolCallId, input } = part;
    return (
      <BoilerplateSelectorTool
        key={toolCallId}
        message={input?.message || "Select a boilerplate for your project"}
        sendMessage={sendMessage}
        isLastMessage={isLastMessage}
      />
    );
  },
  "tool-initialize_sandbox": ({ part }) => {
    const { toolCallId, output } = part;
    const status = output?.success === true ? 'success' : output?.success === false ? 'error' : 'loading';
    return (
      <InitializeSandboxTool
        key={toolCallId}
        status={status}
        error={output?.error || output?.message}
      />
    );
  },
  "tool-bash": ({ part }) => {
    const { toolCallId, input, output } = part;
    return (
      <BashTool
        key={toolCallId}
        command={input?.command || ""}
        description={input?.description}
        output={output}
      />
    );
  },
  "tool-apply_migration": ({ part }) => {

    const { toolCallId, input, output, state } = part;
    // Determine status from output (after execution)
    const status = output?.status === "error" ? "error" : output?.status === "success" ? "success" : "pending";
    return (
      <ApplyMigrationTool
        key={toolCallId}
        status={status}
        migrationName={input?.migrationName || output?.migrationName}
        sql={input?.sql}
        description={input?.description}
        message={output?.message}
        error={output?.error}
        state={state}
      />
    );
  },
  "tool-get_design_system": ({ part }) => {
    const { toolCallId, output } = part;
    const isCompleted = !!output;
    return (
      <GetDesignSystemTool
        key={toolCallId}
        isCompleted={isCompleted}
      />
    );
  },
  "tool-update_memory": ({ part }) => {
    const { toolCallId, input, output } = part;
    return (
      <UpdateMemoryTool
        key={toolCallId}
        scope={input?.scope || ""}
        content={input?.content || ""}
        isCompleted={!!output}
      />
    );
  },
  "tool-use_search_agent": ({ part }) => {
    const { toolCallId, input, output } = part;
    return (
      <UseSearchAgentTool
        key={toolCallId}
        query={input?.query || ""}
        context={input?.context}
        output={output}
      />
    );
  },
  "tool-search_tools": ({ part }) => {
    const { toolCallId, input, output } = part;
    return (
      <SearchToolsTool
        key={toolCallId}
        query={input?.query || ""}
        integration={input?.integration}
        limit={input?.limit}
        output={output}
      />
    );
  },
  "tool-request_setup_integration": ({ part, sendMessage, isLastMessage, isLoading, addToolOutput }) => {
    const { toolCallId, input, output } = part;
    return (
      <RequestSetupIntegrationTool
        key={toolCallId}
        integrationId={input?.integrationId || ""}
        toolCallId={toolCallId || ""}
        output={output}
        isLastMessage={isLastMessage}
        isStreaming={isLoading}
        sendMessage={sendMessage || (() => Promise.resolve())}
        addToolOutput={addToolOutput}
      />
    );
  },
};

const PurePreviewMessage = ({
  chatId,
  message,
  isLoading,
  setMessages,
  regenerate,
  addToolOutput,
  sendMessage,
  isLastMessage,
}: {
  chatId: string;
  message: ChatMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  regenerate: UseChatHelpers<ChatMessage>["regenerate"];
  isReadonly: boolean;
  requiresScrollPadding: boolean;
  sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
  isLastMessage: boolean;
  addToolOutput: UseChatHelpers<ChatMessage>["addToolOutput"];
}) => {
  const [mode, setMode] = useState<"view" | "edit">("view");

  const attachmentsFromMessage = message.parts.filter(
    (part) => part.type === "file"
  );

  useDataStream();

  return (
    <motion.div
      animate={{ opacity: 1 }}
      className="group/message w-full"
      data-role={message.role}
      data-testid={`message-${message.role}`}
      initial={{ opacity: 0 }}
    >
      <div
        className={cn("flex flex-col w-full gap-2 md:gap-3", {
          "items-end": message.role === "user" && mode !== "edit",
          "items-start": message.role === "assistant",
        })}
      >
        <div
          className={cn("flex flex-col gap-[10px] text-sm", {
            "gap-2 md:gap-3": message.parts?.some(
              (p) => p.type === "text" && p.text?.trim()
            ),
            "w-full":
              (message.role === "assistant") ||
              mode === "edit",
            "max-w-[calc(100%-2.5rem)] sm:max-w-[min(fit-content,80%)]":
              message.role === "user" && mode !== "edit",
          })}
        >
          {attachmentsFromMessage.length > 0 && (
            <div
              className="flex flex-row justify-end gap-2"
              data-testid={"message-attachments"}
            >
              {attachmentsFromMessage.map((attachment) => (
                <PreviewAttachment
                  attachment={{
                    name: attachment.filename ?? "file",
                    contentType: attachment.mediaType,
                    url: attachment.url,
                  }}
                  key={attachment.url}
                />
              ))}
            </div>
          )}

          {message.parts?.map((part, index) => {
            const { type } = part;
            const key = `message-${message.id}-part-${index}`;

            if (type === "reasoning" && part.text?.trim().length > 0) {
              // Determine if this reasoning part is still streaming
              // A reasoning part is streaming if:
              // 1. It's the last part in the message AND isLoading is true
              // 2. OR it's the last reasoning part AND there are no non-reasoning parts after it AND isLoading is true
              const isLastPart = index === message.parts.length - 1;
              const remainingParts = message.parts.slice(index + 1);
              const hasNonReasoningPartsAfter = remainingParts.some(
                (p) => p.type !== "reasoning"
              );

              // Find the last reasoning part index
              let lastReasoningIndex = -1;
              for (let i = message.parts.length - 1; i >= 0; i--) {
                const part = message.parts[i];
                if (part && part.type === "reasoning") {
                  lastReasoningIndex = i;
                  break;
                }
              }

              const isLastReasoningPart = index === lastReasoningIndex;
              const isReasoningStreaming = isLoading && (
                isLastPart ||
                (isLastReasoningPart && !hasNonReasoningPartsAfter)
              );

              return (
                <MessageReasoning
                  isLoading={isReasoningStreaming}
                  key={key}
                  reasoning={part.text}
                />
              );
            }

            // Handle tool outputs using the mapping
            if (type.startsWith("tool-") && TOOL_OUTPUT_MAP[type]) {
              return TOOL_OUTPUT_MAP[type]({ part: part as ToolPart, chatId, sendMessage, isLastMessage, isLoading, addToolOutput });
            }

            // Handle dynamic MCP tools (integration tools like linear_create_issue, notion_query, etc.)
            // These are tools discovered via search_tools and executed dynamically
            // The type is "dynamic-tool" with toolName property
            if (type === "dynamic-tool") {
              const dynamicPart = part as ToolPart & { toolName: string; state?: string };
              const toolIsLoading = dynamicPart.state !== "output-available";
              return (
                <DynamicMcpTool
                  key={dynamicPart.toolCallId || `dynamic-${index}`}
                  toolName={dynamicPart.toolName}
                  input={dynamicPart.input}
                  output={dynamicPart.output}
                  error={dynamicPart.output?.isError ? String(dynamicPart.output?.content) : undefined}
                  isLoading={toolIsLoading}
                />
              );
            }

            // Fallback for tool-prefixed MCP tools (legacy format)
            if (type.startsWith("tool-") && !TOOL_OUTPUT_MAP[type]) {
              const toolName = type.replace("tool-", "");
              // Check if it looks like an MCP tool (has underscore indicating integration_action pattern)
              if (toolName.includes("_")) {
                const toolPart = part as ToolPart;
                return (
                  <DynamicMcpTool
                    key={toolPart.toolCallId}
                    toolName={toolName}
                    input={toolPart.input}
                    output={toolPart.output}
                    error={toolPart.output?.error}
                  />
                );
              }
            }

            if (type === 'data-error-fix') {
              const errorData = (part as any).data || {};
              return (
                <div key={key}>
                  <MessageContent
                    className={cn({
                      "text-sm w-fit break-words rounded-md px-3 py-2 text-brand-foreground bg-brand border border-border break-all overflow-hidden": message.role === "user",
                      "bg-transparent text-primary px-0 py-0 text-left": message.role === "assistant",
                    })}
                    data-testid="message-content"
                  >
                    <Response>
                      {`Error: ${errorData.errorMessage}

                      \`\`\`${errorData.errorStack}\`\`\`

Current page URL: ${errorData.navigationUrl || '/'}`}
                    </Response>
                  </MessageContent>
                </div>
              );
            }
            if (type === 'data-refinement-element') {
              const refinementData = (part as any).data || {};
              return (
                <div
                  key={key}
                  className="flex items-center gap-1 rounded-md border bg-purple-500/10 border-purple-500/30 text-purple-600 dark:text-purple-400 px-1.5 py-[3px] text-xs"
                >
                  <span className="font-mono">&lt;{refinementData.componentName}&gt;</span>
                  <span className="text-[10px] text-muted-foreground max-w-[120px] truncate">
                    {refinementData.file}
                  </span>
                </div>
              );
            }

            if (type === "text" && part.text) {
              if (mode === "view") {
                const hasInteractiveCheckboxes =
                  message.role === "assistant" &&
                  hasCheckboxes(part.text) &&
                  sendMessage;

                return (
                  <div key={key}>
                    <MessageContent
                      className={cn({
                        "text-sm w-fit break-words rounded-md px-3 py-2 text-brand-foreground bg-brand border border-border break-all overflow-hidden": message.role === "user",
                        "bg-transparent text-primary px-0 py-0 text-left": message.role === "assistant",
                      })}
                      data-testid="message-content"
                    >
                      {hasInteractiveCheckboxes ? (
                        <InlineContentWithCheckboxes
                          text={part.text}
                          onSubmit={(selectedText) => {
                            sendMessage({
                              role: "user",
                              parts: [
                                {
                                  type: "text",
                                  text: selectedText,
                                },
                              ],
                            });
                          }}
                        />
                      ) : (
                        <Response>{sanitizeText(part.text?.replace(/<thinking>/g, "").replace(/<\/thinking>/g, "").trim())}</Response>
                      )}
                    </MessageContent>
                  </div>
                );
              }

              if (mode === "edit") {
                return (
                  <div
                    className="flex w-full flex-row items-start gap-3"
                    key={key}
                  >
                    <div className="size-8" />
                    <div className="min-w-0 flex-1">
                      <MessageEditor
                        key={message.id}
                        message={message}
                        regenerate={regenerate}
                        setMessages={setMessages}
                        setMode={setMode}
                      />
                    </div>
                  </div>
                );
              }
            }

            return null;
          })}

          {/* {!isReadonly && (
            <MessageActions
              chatId={chatId}
              isLoading={isLoading}
              key={`action-${message.id}`}
              message={message}
              setMode={setMode}
              vote={vote}
            />
          )} */}
        </div>
      </div>
    </motion.div>
  );
};

export const PreviewMessage = memo(
  PurePreviewMessage,
  (prevProps, nextProps) => {
    if (prevProps.isLoading !== nextProps.isLoading) {
      return false;
    }
    if (prevProps.message.id !== nextProps.message.id) {
      return false;
    }
    if (prevProps.requiresScrollPadding !== nextProps.requiresScrollPadding) {
      return false;
    }
    if (!equal(prevProps.message.parts, nextProps.message.parts)) {
      return false;
    }
    if (!equal(prevProps.vote, nextProps.vote)) {
      return false;
    }
    if (prevProps.isLastMessage !== nextProps.isLastMessage) {
      return false;
    }
    // Return true to prevent re-render when all props are equal
    return true;
  }
);

export const ThinkingMessage = () => {
  const role = "assistant";

  return (
    <motion.div
      animate={{ opacity: 1 }}
      className="group/message w-full"
      data-role={role}
      data-testid="message-assistant-loading"
      initial={{ opacity: 0 }}
    >
      <div className="flex items-start justify-start gap-3">
        <div className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-border">
          <SparklesIcon size={14} />
        </div>

        <TextShimmer className="dark:[--base-gradient-color:#C2E0FF] font-medium text-sm italic" duration={1.5}>
          Thinking...
        </TextShimmer>
      </div>
    </motion.div>
  );
};

const LoadingText = ({ children }: { children: React.ReactNode }) => {
  return (
    <motion.div
      animate={{ backgroundPosition: ["100% 50%", "-100% 50%"] }}
      className="flex items-center text-transparent"
      style={{
        background:
          "linear-gradient(90deg, hsl(var(--muted-foreground)) 0%, hsl(var(--muted-foreground)) 35%, hsl(var(--foreground)) 50%, hsl(var(--muted-foreground)) 65%, hsl(var(--muted-foreground)) 100%)",
        backgroundSize: "200% 100%",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
      }}
      transition={{
        duration: 1.5,
        repeat: Number.POSITIVE_INFINITY,
        ease: "linear",
      }}
    >
      {children}
    </motion.div>
  );
};

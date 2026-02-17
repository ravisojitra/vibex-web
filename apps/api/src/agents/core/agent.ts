import type { ModelMessage, StopCondition, PrepareStepFunction, StreamTextResult, ToolCallRepairFunction, LanguageModel } from 'ai';
import { ToolLoopAgent, type ToolLoopAgentOnStepFinishCallback, type ToolLoopAgentOnFinishCallback } from 'ai';
import type { AnthropicProviderOptions } from '@ai-sdk/anthropic';
import type { AgentContext } from '@/features/chat/chat.types';

/**
 * Result from Agent execution
 */
export interface AgentExecutionResult {
  streamResult: StreamTextResult<any, any>;
  agentName: string;
}

export interface AgentConfig {
  name: string;
  instructions: string;
  model: LanguageModel;
  tools?: Record<string, any>;
  temperature?: number;
  experimental_context?: any;
  onFinish?: ToolLoopAgentOnFinishCallback<any>;
  onStepFinish?: ToolLoopAgentOnStepFinishCallback<any>;
  stopWhen?: StopCondition<NoInfer<Record<string, any>>> | StopCondition<NoInfer<Record<string, any>>>[];
  providerOptions?: any;
  prepareStep?: PrepareStepFunction<NoInfer<Record<string, any>>>;
  maxSteps?: number;
  experimental_repairToolCall?: ToolCallRepairFunction<NoInfer<Record<string, any>>>;
  abortSignal?: AbortSignal;
}

/**
 * Extract model ID from a LanguageModel
 */
function extractModelId(model: LanguageModel): string {
  if (typeof model === 'string') return model;
  if (model.modelId) {
    const provider = model.provider || 'unknown';
    const modelId = model.modelId;
    if (modelId.includes('/')) return modelId;
    return `${provider}/${modelId}`;
  }
  return 'unknown/unknown';
}

/**
 * Simple Agent wrapper around ToolLoopAgent
 */
export class Agent {
  readonly name: string;
  readonly tools: Record<string, any>;

  private instructions: string;
  private model: LanguageModel;
  private toolLoopAgent: ToolLoopAgent<any, any, any>;
  private temperature?: number;
  private experimental_context?: AgentContext;
  private onFinish?: ToolLoopAgentOnFinishCallback<any>;
  private onStepFinish?: ToolLoopAgentOnStepFinishCallback<any>;
  private stopWhen?: any;
  private providerOptions?: any;
  private prepareStep?: PrepareStepFunction<NoInfer<Record<string, any>>>;
  private experimental_repairToolCall?: ToolCallRepairFunction<NoInfer<Record<string, any>>>;
  private abortSignal?: AbortSignal;

  constructor(config: AgentConfig) {
    this.name = config.name;
    this.instructions = config.instructions;
    this.model = config.model;
    this.tools = config.tools || {};
    this.temperature = config.temperature;
    this.experimental_context = config.experimental_context;
    this.onFinish = config.onFinish;
    this.stopWhen = config.stopWhen;
    this.providerOptions = config.providerOptions;
    this.prepareStep = config.prepareStep;
    this.experimental_repairToolCall = config.experimental_repairToolCall;
    this.abortSignal = config.abortSignal;

    // Wrap onStepFinish to record usage
    const userOnStepFinish = config.onStepFinish;
    const agentName = this.name;
    const modelId = extractModelId(this.model);
    const context = this.experimental_context;

    this.onStepFinish = async (event) => {
      if (event.usage && context?.usageStore) {
        context.usageStore.record(modelId, agentName, event.usage);
      }
      if (userOnStepFinish) {
        await userOnStepFinish(event);
      }
    };

    this.toolLoopAgent = new ToolLoopAgent({
      model: this.model,
      instructions: {
        role: 'system',
        content: this.instructions,
        providerOptions: {
          anthropic: {
            cacheControl: { type: 'ephemeral' },
          } satisfies AnthropicProviderOptions,
        },
      },
      tools: this.tools,
      temperature: this.temperature,
      experimental_context: this.experimental_context,
      onFinish: this.onFinish,
      onStepFinish: this.onStepFinish,
      stopWhen: this.stopWhen,
      providerOptions: this.providerOptions,
      prepareStep: this.prepareStep,
      experimental_repairToolCall: this.experimental_repairToolCall,
    });
  }

  /**
   * Stream messages through the agent (alias for execute)
   */
  async stream(messages: ModelMessage[]): Promise<StreamTextResult<any, any>> {
    const abortSignal = this.abortSignal || this.experimental_context?.abortSignal;
    const stream = await this.toolLoopAgent.stream({
      options: abortSignal ? { abortSignal } : {},
      messages
    });
    return stream
  }

  // Getters
  getName(): string { return this.name; }
  getInstructions(): string { return this.instructions; }
}

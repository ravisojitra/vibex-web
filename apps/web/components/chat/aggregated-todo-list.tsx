"use client";

import { ListChecks, ChevronUp, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState, useMemo } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import type { ChatMessage } from "@/types/chat";

type Todo = { id: string; content: string; status: 'pending' | 'in_progress' | 'completed' | 'cancelled' };

interface AggregatedTodoListProps {
    messages: ChatMessage[];
}

export function AggregatedTodoList({ messages }: AggregatedTodoListProps) {
    const [isOpen, setIsOpen] = useState(false);
    const lastMessage = messages[messages.length - 1];

    // Extract and merge todos from all messages
    const aggregatedTodos = useMemo(() => {
        const todoMap = new Map<string, Todo>();
        if (lastMessage?.role !== "assistant" || !lastMessage?.parts) {
            return [];
        }

        const todoParts = lastMessage.parts?.filter((part) => part.type === "tool-todo_write") || [];
        if (todoParts.length === 0) {
            return [];
        }
        for (const part of todoParts) {
            const input = (part as { input?: { todos?: Todo[]; merge?: boolean } }).input;
            if (!input?.todos || !Array.isArray(input.todos)) continue;

            const todos = input.todos as Todo[];
            const merge = input.merge ?? false;

            if (merge) {
                // Merge: update existing todos or add new ones
                for (const todo of todos) {
                    todoMap.set(todo.id, todo);
                }
            } else {
                // Replace: clear and set new todos
                todoMap.clear();
                for (const todo of todos) {
                    todoMap.set(todo.id, todo);
                }
            }
        }

        const todos = Array.from(todoMap.values());
        return todos;
    }, [lastMessage]);

    // Don't render if there are no todos
    if (aggregatedTodos.length === 0) {
        return null;
    }

    const completedCount = aggregatedTodos.filter(t => t.status === 'completed').length;
    const totalCount = aggregatedTodos.length;

    return (
        <div className="w-[95%] -mb-2">
            <Collapsible
                open={isOpen}
                onOpenChange={setIsOpen}
                className="bg-background text-foreground flex flex-col rounded-t-md border border-b-0 border-border shadow-lg"
            >
                <CollapsibleTrigger className={`flex cursor-pointer items-center bg-card text-card-foreground py-[6px] px-4 rounded-t-md gap-[10px] group `}>
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                        {aggregatedTodos?.some(todo => todo.status === 'in_progress') ? <Spinner className="size-4" /> : <ListChecks className="size-4" />}
                        <div className="flex flex-col items-start gap-1 flex-1 min-w-0">
                            {completedCount === totalCount ? (
                                <p className="text-sm">All tasks completed</p>
                            ) : (
                                <p className="text-sm">Todo List ({completedCount}/{totalCount})</p>
                            )}
                        </div>
                    </div>
                    {isOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                </CollapsibleTrigger>

                <CollapsibleContent className="p-4 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0">
                    <div className="space-y-1">
                        {aggregatedTodos.map((todo) => (
                            <div key={todo.id} className="flex items-center space-x-2">
                                {todo.status === 'in_progress' ? (
                                    <div className="flex items-center justify-center size-4 shrink-0">
                                        <Spinner className="size-4" />
                                    </div>
                                ) : (
                                    <Checkbox
                                        id={`todo-${todo.id}`}
                                        checked={todo.status === 'completed'}
                                        disabled={true}
                                    />
                                )}
                                <label
                                    htmlFor={`todo-${todo.id}`}
                                    className={`text-sm font-medium leading-[142%] ${todo.status === 'completed'
                                        ? 'line-through opacity-60'
                                        : todo.status === 'in_progress'
                                            ? 'text-primary'
                                            : ''
                                        }`}
                                >
                                    {todo.content}
                                </label>
                            </div>
                        ))}
                    </div>
                </CollapsibleContent>
            </Collapsible>
        </div>
    );
}


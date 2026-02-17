import { ListChecks, ChevronUp, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";

export const TodoWriteTool = ({
    todos,
    merge
}: {
    todos?: Array<{ id: string; content: string; status: 'pending' | 'in_progress' | 'completed' | 'cancelled' }>;
    merge: boolean;
}) => {
    const [isOpen, setIsOpen] = useState(true);
    const completedCount = todos?.filter(t => t.status === 'completed').length || 0;
    const totalCount = todos?.length || 0;

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="bg-background my-1 text-foreground flex flex-col rounded-md border border-border"
        >
            <CollapsibleTrigger className={`flex cursor-pointer items-center bg-card text-card-foreground py-[6px] px-4 rounded-t-md gap-[10px] group ${isOpen ? '' : 'rounded-b-md'}`}>
                <div className="flex items-center gap-2 flex-1 min-w-0">
                    <ListChecks className="size-4" />
                    <div className="flex flex-col items-start gap-1 flex-1 min-w-0">
                        {completedCount === totalCount ? <p>All tasks completed</p> : <p className="text-sm">Todo List</p>}
                    </div>
                </div>
                {isOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </CollapsibleTrigger>

            {todos && todos.length > 0 && (
                <CollapsibleContent className="p-4 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0">
                    <div className="space-y-1">
                        {todos.map((todo, idx) => (
                            <div key={idx} className="flex items-center space-x-2">
                                <Checkbox
                                    id={`${idx}-${todo.content}`}
                                    checked={todo.status === 'completed'}
                                    disabled={true}
                                />
                                <label
                                    htmlFor={`${idx}-${todo.content}`}
                                    className="text-sm font-medium leading-[142%] peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                                >
                                    {todo.content}
                                </label>
                            </div>
                        ))}
                    </div>
                </CollapsibleContent>
            )}
        </Collapsible>
    );
};

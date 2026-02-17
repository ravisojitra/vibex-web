import { Response } from "../elements/response";
export const RequestFulfilledTool = ({ summary }: { summary: string }) => {
    if (!summary) return null;
    return (
        <Response className="text-primary">{summary}</Response>
    );
};

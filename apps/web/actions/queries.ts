'use server'
import { ChatSDKError } from "@/lib/errors";
import { VisibilityType } from "@/types/chat";
import { cookies } from "next/headers";
import { fetcher } from "@/lib/callApi";


export async function saveChatModelAsCookie(model: string) {
  const cookieStore = await cookies();
  cookieStore.set("chat-model", model);
}

export async function getProjectById({ id }: { id: string }) {
  try {
    const chat = await fetcher(`/projects/${id}`);
    return chat?.data;
  } catch (error) {
    console.error('Error fetching chat:', error);
    if (error instanceof ChatSDKError) {
      throw error;
    }
    throw new ChatSDKError("bad_request:database", "Failed to get chat by id");
  }
}

export async function getMessagesByProjectId({ id }: { id: string }) {
  try {
    const response = await fetcher(`/projects/${id}/messages`);
    return response?.data;
  } catch {
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to get messages by project id"
    );
  }
}

export async function getGeneratedFiles({ id }: { id: string }) {
  try {
    const response = await fetcher(`/files/${id}`);
    return response?.data;
  } catch (error) {
    console.error('Error fetching generated files:', error);
    return []
  }
}

export async function updateProjectVisibility({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: VisibilityType;
}) {
  try {
    return await fetcher(`/projects/${chatId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visibility }),
    });
  } catch {
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to update chat visibility by id"
    );
  }
}

export async function deleteTrailingMessages({ id }: { id: string }) {
  try {
    return await fetcher(`/message/${id}/trailing`, {
      method: 'DELETE',
    });
  } catch {
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to delete messages by chat id after timestamp"
    );
  }
}
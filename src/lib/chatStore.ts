import { readLocalData, writeLocalData } from '@/lib/localData';

export type ChatMessage = { id: string; text: string; sender: 'teacher' | 'parent'; time: string };

const conversationKey = (teacherId: string, parentId: string) => `sw-school:conversation:${teacherId}:${parentId}`;

export function getConversation(teacherId: string, parentId: string) {
  return readLocalData<ChatMessage[]>(conversationKey(teacherId, parentId), []);
}

export function appendConversationMessage(teacherId: string, parentId: string, message: ChatMessage) {
  const key = conversationKey(teacherId, parentId);
  const messages = getConversation(teacherId, parentId);
  return writeLocalData(key, [...messages, message]);
}

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

export async function chatJson(_messages: ChatMessage[]) {
  return {};
}

"use client";

import { useParams } from "next/navigation";
import { ChatsView } from "@/components/chats-view";

export default function ChatThreadPage() {
  const params = useParams<{ peer: string }>();
  const peer = decodeURIComponent(params.peer);
  return <ChatsView peer={peer} basePath="/chats" />;
}

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  parseServerMessage,
  type ClientMessage,
  type ServerMessage,
} from "../../../shared/src/protocol.ts";

export type SocketStatus = "connecting" | "open" | "closed";

export function socketUrl(): string {
  const protocol = location.protocol === "https:" ? "wss" : "ws";
  return `${protocol}://${location.host}/ws`;
}

export function useWebSocket(onMessage: (message: ServerMessage) => void) {
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const socketRef = useRef<WebSocket | null>(null);
  const handleMessage = useEffectEvent(onMessage);

  useEffect(() => {
    let attempt = 0;
    let closedByUs = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const connect = (): void => {
      setStatus("connecting");
      const socket = new WebSocket(socketUrl());
      socketRef.current = socket;

      socket.onopen = () => {
        attempt = 0;
        setStatus("open");
      };
      socket.onmessage = (event: MessageEvent<string>) => {
        const message = parseServerMessage(event.data);
        if (message === null)
          console.warn("Message serveur ignoré", event.data);
        else handleMessage(message);
      };
      socket.onclose = () => {
        if (socketRef.current === socket) socketRef.current = null;
        if (closedByUs) return;
        setStatus("closed");
        const delay = Math.min(1000 * 2 ** attempt, 8000);
        attempt += 1;
        retry = setTimeout(connect, delay);
      };
      socket.onerror = () => socket.close();
    };

    connect();
    return () => {
      closedByUs = true;
      clearTimeout(retry);
      socketRef.current?.close();
    };
  }, []);

  const send = useCallback((message: ClientMessage): void => {
    const socket = socketRef.current;
    if (socket !== null && socket.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify(message));
  }, []);

  return { status, send };
}

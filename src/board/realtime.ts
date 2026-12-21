// Jedyne miejsce, które zna API kanałów Supabase Realtime
import { supabase } from '../lib/supabase';

type Handlers = Record<string, (payload: unknown) => void>;

type Options = {
  onStatus?: (status: string) => void;
  delayMs?: number; // opóźnienie przed subskrypcją
};

export type RoomChannel = ReturnType<typeof openChannel>;

export function openChannel(name: string, handlers: Handlers, { onStatus, delayMs }: Options = {}) {
  const channel = supabase.channel(name, { config: { broadcast: { self: false } } });
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  for (const [event, handle] of Object.entries(handlers)) {
    channel.on('broadcast', { event }, ({ payload }) => handle(payload));
  }

  const subscribe = () =>
    channel.subscribe((status) => {
      if (!closed) onStatus?.(status);
    });

  if (delayMs) timer = setTimeout(subscribe, delayMs);
  else subscribe();

  const sendAlways = (event: string, payload: object) => {
    channel.send({ type: 'broadcast', event, payload });
  };

  return {
    // wysyła nawet przed połączeniem (Supabase używa wtedy HTTP)
    sendAlways,
    // wysyła tylko po połączeniu
    send: (event: string, payload: object) => {
      if (channel.state === 'joined') sendAlways(event, payload);
    },
    close: () => {
      closed = true;
      clearTimeout(timer);
      supabase.removeChannel(channel);
    },
  };
}
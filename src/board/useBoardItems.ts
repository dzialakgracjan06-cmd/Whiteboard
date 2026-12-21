import { useEffect, useRef, useState } from 'react';
import { openChannel, type RoomChannel } from './realtime';
import { deleteItemRow, fetchItems, insertItem, updateItemRow } from './itemsRepository';
import {
  FONT_FAMILIES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  newId,
  round1,
  type BoardItem,
  type Camera,
} from '../types';

// Kompresuje i konwertuje wklejony/wgrany obraz do DataURL (max 1400px), aby błyskawicznie działał w Supabase i Realtime
async function fileToOptimizedDataUrl(
  file: Blob
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1400;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Brak kontekstu 2D'));
        ctx.drawImage(img, 0, 0, w, h);
        const isPng = file.type === 'image/png';
        const dataUrl = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.86);
        resolve({ dataUrl, width: w, height: h });
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function useBoardItems(
  roomId: string,
  cameraRef: React.MutableRefObject<Camera>,
  pageCount: number,
  onError: (message: string) => void
) {
  const [items, setItems] = useState<BoardItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const channelRef = useRef<RoomChannel | null>(null);
  const persistTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const reportError = (what: string, error: { message: string }) => {
    console.error(what, error);
    onErrorRef.current(`${what}: ${error.message}`.slice(0, 90));
  };

  useEffect(() => {
    setItems([]);
    setSelectedItemId(null);
    setEditingItemId(null);

    fetchItems(roomId)
      .then(({ data, error }) => {
        if (error) {
          reportError('Nie wczytano pól tekstowych i obrazów', error);
          return;
        }
        if (data) setItems(data as BoardItem[]);
      });

    const channel = openChannel(`board-items:${roomId}`, {
      item_upsert: (payload) => {
        const incoming = payload as BoardItem;
        setItems((prev) => {
          const exists = prev.some((it) => it.id === incoming.id);
          return exists
            ? prev.map((it) => (it.id === incoming.id ? incoming : it))
            : [...prev, incoming];
        });
      },
      item_delete: (payload) => {
        const { id } = payload as { id: string };
        setItems((prev) => prev.filter((it) => it.id !== id));
        setSelectedItemId((cur) => (cur === id ? null : cur));
        setEditingItemId((cur) => (cur === id ? null : cur));
      },
    });

    channelRef.current = channel;
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [roomId]);

  const broadcastItem = (item: BoardItem) => {
    channelRef.current?.send('item_upsert', item);
  };

  const createTextAt = async (worldX: number, worldY: number, defaultColor = '#18181b') => {
    const width = Math.min(340, WORLD_WIDTH - worldX - 16);
    const item: BoardItem = {
      id: newId(),
      room_id: roomId,
      kind: 'text',
      x: round1(Math.max(12, worldX)),
      y: round1(Math.max(12, worldY)),
      width: Math.max(160, width),
      height: 44,
      rotation: 0,
      content: '',
      font_family: FONT_FAMILIES[0].value,
      font_size: 22,
      color: defaultColor,
      bold: false,
      italic: false,
      underline: false,
      text_align: 'left',
    };

    setItems((prev) => [...prev, item]);
    setSelectedItemId(item.id);
    setEditingItemId(item.id);
    broadcastItem(item);
    const { error } = await insertItem(item);
    if (error) reportError('Nie zapisano pola tekstowego', error);
  };

  const addImageFromBlob = async (blob: Blob) => {
    const { dataUrl, width, height } = await fileToOptimizedDataUrl(blob);
    const cam = cameraRef.current;
    const centerWorldX = (-cam.x + window.innerWidth / 2) / cam.scale;
    const centerWorldY = (-cam.y + window.innerHeight / 2) / cam.scale;

    const targetW = Math.min(440, width, WORLD_WIDTH - 40);
    const targetH = round1((targetW / width) * height);
    const maxY = Math.max(1, pageCount) * WORLD_HEIGHT;

    const item: BoardItem = {
      id: newId(),
      room_id: roomId,
      kind: 'image',
      x: round1(Math.max(16, Math.min(WORLD_WIDTH - targetW - 16, centerWorldX - targetW / 2))),
      y: round1(Math.max(16, Math.min(maxY - targetH - 16, centerWorldY - targetH / 2))),
      width: round1(targetW),
      height: targetH,
      rotation: 0,
      image_url: dataUrl,
    };

    setItems((prev) => [...prev, item]);
    setSelectedItemId(item.id);
    setEditingItemId(null);
    broadcastItem(item);
    const { error } = await insertItem(item);
    if (error) reportError('Nie zapisano obrazu', error);
  };

  const updateItem = async (id: string, patch: Partial<BoardItem>, persist = true) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it, ...patch };
        broadcastItem(next);
        return next;
      })
    );

    if (persist) {
      // Lekki debounce podczas płynnego przeciągania/obracania, żeby nie zalewać bazy dziesiątkami zapytań na sekundę
      const prevTimer = persistTimersRef.current.get(id);
      if (prevTimer) clearTimeout(prevTimer);

      const timer = window.setTimeout(async () => {
        persistTimersRef.current.delete(id);
        const { error } = await updateItemRow(id, patch);
        if (error) reportError('Nie zapisano zmian', error);
      }, 150);

      persistTimersRef.current.set(id, timer);
    }
  };

  const deleteItem = async (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setSelectedItemId((cur) => (cur === id ? null : cur));
    setEditingItemId((cur) => (cur === id ? null : cur));
    channelRef.current?.send('item_delete', { id });
    const { error } = await deleteItemRow(id);
    if (error) reportError('Nie usunięto z bazy', error);
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) return;
      const clipItems = e.clipboardData?.items;
      if (!clipItems) return;
      for (const clip of Array.from(clipItems)) {
        if (clip.type.startsWith('image/')) {
          const blob = clip.getAsFile();
          if (blob) {
            e.preventDefault();
            addImageFromBlob(blob);
          }
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [roomId, pageCount]);

  return {
    items,
    selectedItemId,
    editingItemId,
    setSelectedItemId,
    setEditingItemId,
    createTextAt,
    addImageFromBlob,
    updateItem,
    deleteItem,
  };
}
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Event handlers to spread onto an element that can receive a drop. */
export interface DropHandlers {
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
}

/**
 * Drag-and-drop with live feedback. While a card is dragged, each target asks the game rules
 * whether the dragged card(s) could land there:
 *   - legal: the drop is accepted and the target is reported as `hover`, so it can glow
 *   - not legal: the drop is refused, and the browser shows its "not allowed" cursor
 *
 * `Src` is whatever the game uses to describe where the dragged cards came from.
 */
export function useDragDrop<Src>() {
  const source = useRef<Src | null>(null);
  // key of the target currently under the pointer, only while the drop there would be legal
  const [hover, setHover] = useState<string | null>(null);

  // The browser's own drag preview is always semi-transparent, so it is replaced by an opaque
  // copy of the dragged cards that follows the pointer (see startGhost).
  useEffect(() => {
    let ghost: Ghost | null = null;
    const begin = (e: DragEvent) => {
      ghost?.remove();
      ghost = startGhost(e);
    };
    const follow = (e: DragEvent) => ghost?.move(e.clientX, e.clientY);
    // A drag can end anywhere (dropped outside the board, cancelled with Escape): always reset.
    const end = () => {
      ghost?.remove();
      ghost = null;
      source.current = null;
      setHover(null);
    };
    // Capture phase for start/move: card handlers stop propagation, and these must see every
    // card drag. The reset must NOT use the capture phase: it would run before the target's
    // onDrop and clear `source`, so a legal drop would do nothing.
    const opts = { capture: true };
    window.addEventListener("dragstart", begin, opts);
    window.addEventListener("dragover", follow, opts);
    window.addEventListener("drag", follow, opts);
    window.addEventListener("dragend", end);
    window.addEventListener("drop", end);
    return () => {
      ghost?.remove();
      window.removeEventListener("dragstart", begin, opts);
      window.removeEventListener("dragover", follow, opts);
      window.removeEventListener("drag", follow, opts);
      window.removeEventListener("dragend", end);
      window.removeEventListener("drop", end);
    };
  }, []);

  /** Call from onDragStart with where the dragged cards come from. */
  const start = useCallback((src: Src) => {
    source.current = src;
  }, []);

  /**
   * Handlers for one drop target.
   * @param key      stable id for the target, compared against `hover`
   * @param canDrop  would dropping `src` here be legal? (called repeatedly while hovering)
   * @param onDrop   perform the move
   */
  const target = useCallback(
    (key: string, canDrop: (src: Src) => boolean, onDrop: (src: Src) => void): DropHandlers => ({
      onDragOver: (e) => {
        const src = source.current;
        if (src === null) return; // not one of our card drags
        if (canDrop(src)) {
          e.preventDefault(); // accept the drop
          e.dataTransfer.dropEffect = "move";
          setHover(key);
        } else {
          e.dataTransfer.dropEffect = "none";
          setHover((h) => (h === key ? null : h));
        }
      },
      onDragLeave: (e) => {
        // moving between a target's own child elements also fires dragleave; ignore those
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setHover((h) => (h === key ? null : h));
      },
      onDrop: (e) => {
        e.preventDefault();
        const src = source.current;
        source.current = null;
        setHover(null);
        if (src !== null && canDrop(src)) onDrop(src);
      },
    }),
    [],
  );

  return { start, target, hover };
}

interface Ghost {
  move: (clientX: number, clientY: number) => void;
  remove: () => void;
}

/** 1×1 transparent image used to hide the browser's translucent drag preview. */
let blankImage: HTMLImageElement | null = null;
function blank() {
  if (!blankImage) {
    blankImage = new Image(1, 1);
    blankImage.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  }
  return blankImage;
}

/**
 * Give a cloned subtree its own ids. The face-card SVGs refer to their own parts by id
 * (clipPath, <use>); left alone, the copy's references would resolve to the hidden original.
 */
function renameIds(root: HTMLElement) {
  const renamed = new Map<string, string>();
  root.querySelectorAll("[id]").forEach((n) => {
    const fresh = `${n.id}-drag`;
    renamed.set(n.id, fresh);
    n.id = fresh;
  });
  if (!renamed.size) return;
  const ref = /#([^\s)"']+)/g;
  root.querySelectorAll("*").forEach((n) => {
    for (const a of Array.from(n.attributes)) {
      if (!a.value.includes("#")) continue;
      const v = a.value.replace(ref, (m, id: string) => (renamed.has(id) ? `#${renamed.get(id)}` : m));
      if (v !== a.value) n.setAttribute(a.name, v);
    }
  });
}

/**
 * Called at the start of every drag on the page. For a card drag on a board it hides the native
 * preview and shows an opaque copy of the dragged element (a card, or a card with the stack on
 * it) under the pointer, while the original is hidden so the cards look lifted off the table.
 */
function startGhost(e: DragEvent): Ghost | null {
  const el = e.target instanceof HTMLElement ? e.target : null;
  const board = el?.closest<HTMLElement>(".board");
  if (!el || !board || !e.dataTransfer) return null;

  const rect = el.getBoundingClientRect();
  const grabX = e.clientX - rect.left;
  const grabY = e.clientY - rect.top;

  // The copy lives inside the board so card sizes (--cw, --ch, …) resolve exactly as on the
  // table, and inside a copy of the column wrapper so a column's stack spacing does too.
  const column = el.closest<HTMLElement>(".column");
  const ghost = document.createElement("div");
  ghost.className = column ? "drag-ghost column" : "drag-ghost";
  if (column) ghost.setAttribute("style", column.getAttribute("style") ?? "");
  ghost.style.minHeight = "0";
  const copy = el.cloneNode(true) as HTMLElement;
  copy.style.position = "static";
  renameIds(copy);
  ghost.appendChild(copy);

  // The copy is clipped by a layer that exactly covers the visible window, so dragging near or
  // past an edge never makes the page larger (which showed scrollbars and shifted the table).
  const wrap = document.createElement("div");
  wrap.className = "drag-layer";
  wrap.setAttribute("aria-hidden", "true");
  wrap.appendChild(ghost);

  const move = (x: number, y: number) => {
    // `drag` reports 0,0 in some browsers as the drag ends; ignore it
    if (x === 0 && y === 0) return;
    const b = board.getBoundingClientRect();
    const root = document.documentElement;
    Object.assign(wrap.style, {
      left: `${-b.left - board.clientLeft}px`,
      top: `${-b.top - board.clientTop}px`,
      width: `${root.clientWidth}px`,
      height: `${root.clientHeight}px`,
    });
    ghost.style.transform = `translate(${x - grabX}px, ${y - grabY}px)`;
  };
  move(e.clientX, e.clientY);
  board.appendChild(wrap);
  e.dataTransfer.setDragImage(blank(), 0, 0);

  // Hiding the original in the same tick would cancel the drag in some browsers.
  const frame = requestAnimationFrame(() => el.classList.add("drag-source"));
  return {
    move,
    remove: () => {
      cancelAnimationFrame(frame);
      el.classList.remove("drag-source");
      wrap.remove();
    },
  };
}

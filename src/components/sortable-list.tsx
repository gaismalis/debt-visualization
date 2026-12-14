"use client";

import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";

type Handle = { dragHandle: ReactNode; moveButtons: ReactNode };

/**
 * Vertical list reorderable by drag-and-drop or move up/down buttons (accessible fallback).
 * `onReorder` receives the full new id order.
 */
export function SortableList<T extends { id: number }>(props: {
  items: T[];
  itemLabel: (item: T) => string;
  onReorder: (ids: number[]) => void;
  renderItem: (item: T, handle: Handle) => ReactNode;
}) {
  const [order, setOrder] = useState(props.items.map((i) => i.id));
  const [prevItems, setPrevItems] = useState(props.items);
  if (prevItems !== props.items) {
    setPrevItems(props.items);
    setOrder(props.items.map((i) => i.id));
  }
  const byId = new Map(props.items.map((i) => [i.id, i]));
  const items = order.map((id) => byId.get(id)).filter((i): i is T => Boolean(i));

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function commit(next: number[]) {
    setOrder(next);
    props.onReorder(next);
  }

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = order.indexOf(Number(e.active.id));
    const to = order.indexOf(Number(e.over.id));
    commit(arrayMove(order, from, to));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={order} strategy={verticalListSortingStrategy}>
        <ul className="divide-y">
          {items.map((item, index) => (
            <SortableItem
              key={item.id}
              id={item.id}
              label={props.itemLabel(item)}
              canUp={index > 0}
              canDown={index < items.length - 1}
              onMove={(delta) => commit(arrayMove(order, index, index + delta))}
              render={(handle) => props.renderItem(item, handle)}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableItem(props: {
  id: number;
  label: string;
  canUp: boolean;
  canDown: boolean;
  onMove: (delta: number) => void;
  render: (handle: Handle) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.id,
  });
  const dragHandle = (
    <button
      type="button"
      className="mb-1 cursor-grab self-end rounded p-1 text-muted-foreground hover:bg-muted"
      aria-label={`Drag to reorder ${props.label}`}
      {...attributes}
      {...listeners}
    >
      <GripVertical className="size-4" />
    </button>
  );
  const moveButtons = (
    <>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        disabled={!props.canUp}
        onClick={() => props.onMove(-1)}
        aria-label={`Move ${props.label} up`}
      >
        <ArrowUp />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        disabled={!props.canDown}
        onClick={() => props.onMove(1)}
        aria-label={`Move ${props.label} down`}
      >
        <ArrowDown />
      </Button>
    </>
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-10 bg-background opacity-80 shadow" : undefined}
    >
      {props.render({ dragHandle, moveButtons })}
    </li>
  );
}

interface TableSelectionLayerProps {
  rect: DOMRect | null;
}

export function TableSelectionLayer({ rect }: TableSelectionLayerProps) {
  if (!rect) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed z-[calc(var(--z-floating)+4)] pointer-events-none rounded-[3px] border-2 border-primary/80"
      style={{
        top: `${rect.top}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
      }}
    />
  );
}

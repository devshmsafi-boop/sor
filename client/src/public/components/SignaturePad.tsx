import React, { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { Button } from "../../components/ui/primitives";

interface SignaturePadProps {
  /** Appelé à chaque trait terminé avec le PNG base64, ou `null` si effacé. */
  onChange: (dataUrl: string | null) => void;
  /** Hauteur du canvas en pixels CSS (la largeur suit le conteneur). */
  height?: number;
  error?: string;
  signatureLabel?: string;
}

/**
 * Capture de signature manuscrite en canvas HTML natif.
 *
 * Pas de dépendance externe (pas de `signature_pad`) : une implémentation
 * pointerdown/pointermove/pointerup suffit pour ce besoin, et reste cohérente
 * avec le reste du projet (aucune dépendance ajoutée sans nécessité réelle).
 * Le canvas est redimensionné au `devicePixelRatio` pour un tracé net sur
 * écrans HiDPI, tout en gardant des coordonnées logiques (CSS px) pour le
 * dessin.
 */
export function SignaturePad({ onChange, height = 160, error, signatureLabel = "Visa représentant du contractant" }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [hasStroke, setHasStroke] = useState(false);

  // (Re)dimensionne le canvas au conteneur, en conservant le contenu déjà
  // tracé n'est pas nécessaire ici : un redimensionnement réel (rotation,
  // resize fenêtre) efface la signature en cours — le formulaire redemande
  // alors la signature, ce qui est acceptable pour ce composant.
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    function resize() {
      if (!canvas || !container) return;
      const ratio = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(ratio, ratio);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = "#1c2733";
      }
    }

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [height]);

  function pointFromEvent(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPointRef.current = pointFromEvent(e);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const point = pointFromEvent(e);
    const last = lastPointRef.current ?? point;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastPointRef.current = point;
    if (!hasStroke) setHasStroke(true);
  }

  function finishStroke() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas && hasStroke) {
      onChange(canvas.toDataURL("image/png"));
    }
  }

  function handleClear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
    onChange(null);
  }

  return (
    <div>
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-[10px] border border-line bg-white"
        style={{ height }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerLeave={finishStroke}
          onPointerCancel={finishStroke}
        />
        {!hasStroke && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[12px] text-ink3">
            Signez ici avec la souris ou le doigt
          </span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between">
        {error ? (
          <span className="text-[11.5px] text-bad">{error}</span>
        ) : (
          <span className="text-[11.5px] text-ink3">{signatureLabel}</span>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={handleClear}>
          <Eraser className="h-3.5 w-3.5" />
          Effacer
        </Button>
      </div>
    </div>
  );
}

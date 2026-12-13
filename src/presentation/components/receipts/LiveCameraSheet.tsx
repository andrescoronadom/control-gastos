import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Camera } from 'lucide-react';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';

export interface LiveCameraSheetProps {
  open: boolean;
  onClose: () => void;
  onCaptured: (file: File) => void;
}

export function LiveCameraSheet({
  open,
  onClose,
  onCaptured,
}: LiveCameraSheetProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
      setReady(false);
      setCameraError(null);
      return;
    }

    let cancelled = false;

    async function startCamera() {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraError(
          'Tu navegador no permite acceso directo a la cámara desde aquí. Usa "Tomar Foto" o "Elegir de Galería".',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setReady(true);
      } catch {
        if (!cancelled) {
          setCameraError(
            'No pudimos abrir la cámara. Verifica el permiso de cámara en la configuración de tu navegador.',
          );
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
    };
  }, [open]);

  function handleCapture() {
    const video = videoRef.current;
    if (!video || !ready) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 1600;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('No se pudo capturar la imagen. Intenta nuevamente.');
          return;
        }
        const file = new File([blob], `factura-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        onCaptured(file);
        onClose();
      },
      'image/jpeg',
      0.88,
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Cámara integrada"
      description="Encuadra la factura y pulsa Capturar foto."
    >
      <div className="space-y-4">
        {cameraError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]"
          >
            <AlertCircle
              className="h-4 w-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{cameraError}</span>
          </div>
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full max-h-[55dvh] rounded-2xl bg-black object-cover"
          />
        )}

        <div className="flex flex-col-reverse sm:flex-row gap-2">
          <Button variant="secondary" size="md" fullWidth onClick={onClose}>
            Cancelar
          </Button>
          {!cameraError ? (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              disabled={!ready}
              onClick={handleCapture}
            >
              <Camera className="h-5 w-5" aria-hidden="true" />
              <span>Capturar foto</span>
            </Button>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as Record<string, unknown>;
  const ctor = (win.SpeechRecognition ?? win.webkitSpeechRecognition) as
    | SpeechRecognitionCtor
    | undefined;
  return typeof ctor === 'function' ? ctor : null;
}

/**
 * Verifica en runtime si el navegador soporta Web Speech API sin lanzar errores.
 */
export function isVoiceRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

function mapSpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permiso de micrófono denegado. Actívalo en tu navegador o escribe abajo.';
    case 'no-speech':
      return 'No escuchamos voz. Intenta acercarte al micrófono o escribe abajo.';
    case 'audio-capture':
      return 'No encontramos un micrófono activo en este dispositivo.';
    case 'network':
      return 'El reconocimiento de voz requiere conexión a internet en este navegador.';
    default:
      return 'Tu navegador no pudo completar el dictado. Puedes escribir abajo sin problema.';
  }
}

export interface VoiceCaptureOptions {
  lang?: string;
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface VoiceCaptureSession {
  stop: () => void;
}

/**
 * Inicia una sesión única de dictado por voz en español (`es-CO`) con fallback seguro.
 */
export function startVoiceCapture(
  options: VoiceCaptureOptions,
): VoiceCaptureSession | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError(
      'Tu navegador no soporta dictado directo o no tiene permiso. Escribe abajo en tus palabras.',
    );
    return null;
  }

  try {
    const recognition = new Ctor();
    recognition.lang = options.lang ?? 'es-CO';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      let full = '';
      let isFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        full += result[0]?.transcript ?? '';
        if (result.isFinal) {
          isFinal = true;
        }
      }
      options.onTranscript(full.trim(), isFinal);
    };

    recognition.onerror = (event) => {
      options.onError(mapSpeechError(event.error));
    };

    recognition.onend = () => {
      options.onEnd();
    };

    recognition.start();

    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // Ignorar si ya estaba detenido
        }
      },
    };
  } catch {
    options.onError(
      'Tu navegador no soporta dictado directo o no tiene permiso. Escribe abajo en tus palabras.',
    );
    return null;
  }
}

import { useEffect } from 'react';
import { preloadAudio } from './engine';

/**
 * Baixa o Tone.js com o navegador ocioso, para o primeiro toque já começar o áudio no gesto
 * (no WebKit, um `start()` fora do gesto fica pendente para sempre).
 */
export function useIdleAudioPreload(): void {
  useEffect(() => {
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => void preloadAudio(), { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(() => void preloadAudio(), 1500);
    return () => clearTimeout(t);
  }, []);
}

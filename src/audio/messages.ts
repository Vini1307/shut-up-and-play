/** Começo comum dos avisos de quando `playStrum` devolve `{ ok: false }`. */
const AUDIO_FAILED = 'Não foi possível carregar o áudio.';

/** Aviso no cartão de acorde. */
export const AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} O diagrama continua funcionando.`;

/** Aviso na lista de cordas soltas de uma afinação. */
export const OPEN_STRINGS_AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} As notas das cordas continuam aqui.`;

/** Aviso no afinador, ao ouvir a nota de referência. */
export const TUNER_AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} O afinador pelo microfone continua funcionando.`;

/** Aviso no montador de progressão, ao tocar o loop. */
export const LOOP_AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} Os compassos e os desenhos continuam aqui.`;

/** Aviso na batida de uma música, ao tocar com o metrônomo. */
export const BATIDA_AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} As setas da batida continuam aqui.`;

/** Aviso na página de escala, ao ouvir a escala. */
export const SCALE_AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} O braço e os desenhos continuam aqui.`;

/** Aviso na página de intervalo, ao ouvir as duas notas. */
export const INTERVAL_AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} O braço e os desenhos continuam aqui.`;

/** Aviso na tab de uma técnica, ao ouvir o exercício. */
export const TAB_AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} A tab continua aqui.`;

/** Aviso no Modo Maestro, ao tocar com gestos. */
export const MAESTRO_AUDIO_FAILED_MESSAGE = `${AUDIO_FAILED} Feche a mão e faça o gesto de novo para tentar.`;

import type { MicState } from './useMicPitch';

/** Erros do microfone, no afinador e no treinador de notas. */
export const MIC_MESSAGES: Partial<Record<MicState, string>> = {
  negado:
    'O navegador bloqueou o microfone. Libere o acesso nas configurações do site (ícone ao lado do endereço) e tente de novo.',
  'sem-microfone': 'Não encontramos um microfone. Conecte um e tente de novo.',
  inseguro: 'O microfone só funciona em páginas seguras (https).',
  'sem-suporte':
    'Este navegador não dá acesso ao microfone. Tente o Chrome, o Safari ou o Firefox atualizados.',
  erro: 'Não foi possível usar o microfone.',
};

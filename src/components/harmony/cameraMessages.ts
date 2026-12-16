import type { CameraState, StopReason } from './useHandCamera';

const MESSAGES: Record<CameraState, string> = {
  idle: '',
  pedindo: 'Permita o uso da câmera no aviso do navegador.',
  carregando: 'Baixando o reconhecedor de mãos…',
  ativa: 'Câmera ligada. Mostre as duas mãos.',
  negado:
    'O navegador bloqueou a câmera. Libere o acesso nas configurações do site (ícone ao lado do endereço) e tente de novo.',
  'sem-camera': 'Não encontramos uma câmera. Conecte uma e tente de novo.',
  'em-uso': 'A câmera está em uso por outro programa. Feche-o e tente de novo.',
  inseguro: 'A câmera só funciona em páginas seguras (https).',
  'sem-suporte':
    'Este navegador não consegue reconhecer as mãos. Tente o Chrome, o Edge, o Safari ou o Firefox atualizados.',
  erro: 'Não foi possível ligar o reconhecimento das mãos. Tente de novo.',
};

const REASONS: Record<StopReason, string> = {
  aba: 'A câmera foi desligada porque você saiu desta aba. Ative de novo para continuar.',
  download: 'O download falhou. Confira a internet e tente de novo.',
  desconectada: 'A câmera foi desligada ou desconectada. Confira e tente de novo.',
};

/** Texto do estado da câmera no Modo Maestro (vazio antes de ativar). */
export function cameraMessage(state: CameraState, reason: StopReason | null): string {
  return reason ? REASONS[reason] : MESSAGES[state];
}

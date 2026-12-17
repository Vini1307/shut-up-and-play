import { useSyncExternalStore } from 'react';
import { isIos } from '../../audio/iosNotice';
import { install, installOffer, isInstalled } from '../../pwa/install';
import styles from './SettingsSheet.module.css';

/**
 * Convite discreto para instalar: botão quando o navegador oferece; no iPhone, que nunca oferece,
 * uma linha de texto. Instalado, some.
 */
export function InstallHint() {
  const offered = useSyncExternalStore(installOffer.subscribe, installOffer.get, installOffer.getServer);
  if (isInstalled()) return null;
  if (offered) {
    return (
      <div className={styles.install}>
        <button type="button" className={styles.installButton} onClick={install}>
          Instalar no aparelho
        </button>
        <p className={styles.hint}>Abre em tela cheia. Afinador, metrônomo, trilha e treino funcionam sem internet.</p>
      </div>
    );
  }
  if (isIos()) {
    // no iPhone o app instalado tem armazenamento próprio: o progresso do Safari não aparece nele
    return (
      <p className={styles.hint}>
        Para instalar: Compartilhar → Adicionar à Tela de Início. O progresso não vai junto: salve uma cópia e restaure no app.
      </p>
    );
  }
  return null;
}

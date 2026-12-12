import { useState } from 'react';
import { url } from '../../lib/url';
import { isFirstVisit } from '../../stores/settings';
import { getTuning, parseNote } from '../../theory';
import { ChordCard } from '../chord/ChordCard';
import { LeftyToggle, SettingsSheet } from '../settings/SettingsSheet';
import { ThemeSwitcher } from '../settings/ThemeSwitcher';
import styles from './FirstVisit.module.css';

// acorde do dia fixo por enquanto: Mi menor na afinação padrão
const DAY_ROOT = parseNote('E')!;
const PADRAO = getTuning('padrao')!;

const SHORTCUTS = [
  { href: url('/acordes/'), label: 'Ver todos os acordes', note: 'Diagrama, notas e som de cada acorde.' },
  { href: url('/afinacoes/'), label: 'Afinações', note: 'Padrão, Drop D, meio tom abaixo e outras.' },
  { href: url('/musicas/'), label: 'Músicas', note: 'Busque por música ou artista, em português, japonês ou romaji.' },
  { href: url('/trilha/0/'), label: 'Trilha de estudo', note: 'Do primeiro dia aos primeiros riffs.' },
  { href: url('/afinador/'), label: 'Afinador', note: 'Para afinar pelo microfone ou de ouvido.' },
  { href: url('/metronomo/'), label: 'Metrônomo', note: 'Para tocar no tempo, com swing e compassos ímpares.' },
  { href: url('/campo-harmonico/'), label: 'Campo harmônico', note: 'Os acordes de cada tom e progressões para tocar em loop.' },
  { href: url('/transpositor/'), label: 'Transpositor', note: 'Troque o tom de uma cifra e veja onde pôr o capotraste.' },
];

/** Todo mundo ouve um acorde logo na home, na primeira visita e nas seguintes. */
function DayChord() {
  return (
    <section className={styles.day} aria-labelledby="dia-titulo">
      <h2 id="dia-titulo" className={styles.dayTitle}>
        Acorde do dia
      </h2>
      <ChordCard root={DAY_ROOT} quality="menor" tuning={PADRAO} />
    </section>
  );
}

function Preferences() {
  return (
    <section className={styles.prefs} aria-labelledby="prefs-titulo">
      <div className={styles.prefsHead}>
        <h2 id="prefs-titulo" className={styles.h2}>
          Do seu jeito
        </h2>
        <SettingsSheet />
      </div>
      <ThemeSwitcher />
      <div className={styles.lefty}>
        <LeftyToggle />
      </div>
    </section>
  );
}

/**
 * Ilha da home. Decide uma vez, ao montar, entre a apresentação seguida do acorde do dia
 * (primeira visita: nenhuma chave `sup:*` salva) e o acorde do dia com atalhos. O acorde
 * aparece nos dois casos. A decisão não muda no meio da visita, mesmo que o usuário troque o
 * tema (o que grava uma chave).
 */
export function FirstVisit() {
  const [first] = useState(isFirstVisit);

  return (
    <div className={styles.home}>
      {first ? (
        <>
          <section className={styles.welcome} aria-labelledby="oque-titulo">
            <h2 id="oque-titulo" className={styles.h2}>
              O que é o Shut Up &amp; Play
            </h2>
            <p className={styles.about}>
              Um lugar para aprender guitarra tocando. Acordes com diagrama e som em várias
              afinações, uma trilha de estudo em níveis curtos e músicas de verdade para praticar
              desde a primeira semana. Tudo grátis, sem cadastro.
            </p>
            <div className={styles.actions}>
              <a className={styles.start} href={url('/trilha/0/')}>
                Comece aqui
              </a>
              <a className={styles.skip} href={url('/acordes/')}>
                Já toco, quero ir direto para as ferramentas
              </a>
              <a className={styles.skip} href={url('/musicas/')}>
                Ver músicas para tocar
              </a>
            </div>
          </section>
          <DayChord />
        </>
      ) : (
        <>
          <div className={styles.dayRow}>
            <DayChord />
            <nav className={styles.shortcuts} aria-label="Atalhos">
              <ul role="list">
                {SHORTCUTS.map((s) => (
                  <li key={s.href}>
                    <a href={s.href}>
                      <span className={styles.shortcutLabel}>{s.label}</span>
                      <span className={styles.shortcutNote}>{s.note}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </>
      )}
      <Preferences />
    </div>
  );
}

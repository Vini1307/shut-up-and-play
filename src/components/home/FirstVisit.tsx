import { useStore } from '@nanostores/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  continueTarget,
  DAY_CHORDS,
  nextTrailStep,
  pickOfDay,
  riffOfDay,
  songForChord,
  songOfDay,
  type PanelLevel,
  type PanelSong,
} from '../../lib/homePanel';
import { scaleTitle } from '../../lib/scaleRoutes';
import { trailDoneText } from '../../lib/trail';
import { url } from '../../lib/url';
import { generateRiff } from '../../riff/generate';
import { riffSearch } from '../../riff/params';
import { respelledNotes } from '../../riff/spelling';
import { $progress, type Progress } from '../../stores/progress';
import { isFirstVisit } from '../../stores/settings';
import { $tabPlaying } from '../../stores/tabPlayback';
import { parseTab, tabSteps } from '../../tab';
import { getTuning, notePt, parseNote } from '../../theory';
import { ChordCard } from '../chord/ChordCard';
import { LeftyToggle, SettingsSheet } from '../settings/SettingsSheet';
import { ThemeSwitcher } from '../settings/ThemeSwitcher';
import { useSettings } from '../settings/useSettings';
import { Tab } from '../tab/Tab';
import { LevelProgress } from '../trail/LevelProgress';
import styles from './FirstVisit.module.css';

const PADRAO = getTuning('padrao')!;

const SHORTCUTS = [
  { href: url('/treino/'), label: 'Treino de hoje', note: '15, 30 ou 60 minutos no seu nível, com timer e metrônomo.' },
  { href: url('/acordes/'), label: 'Ver todos os acordes', note: 'Diagrama, notas e som de cada acorde.' },
  { href: url('/afinacoes/'), label: 'Afinações', note: 'Padrão, Drop D, meio tom abaixo e outras.' },
  { href: url('/musicas/'), label: 'Músicas', note: 'Busque por música ou artista, em português, japonês ou romaji.' },
  { href: url('/trilha/'), label: 'Trilha de estudo', note: '8 níveis, do primeiro acorde ao improviso.' },
  { href: url('/afinador/'), label: 'Afinador', note: 'Para afinar pelo microfone ou de ouvido.' },
  { href: url('/metronomo/'), label: 'Metrônomo', note: 'Para tocar no tempo, com swing e compassos ímpares.' },
  { href: url('/campo-harmonico/'), label: 'Campo harmônico', note: 'Os acordes de cada tom e progressões para tocar em loop.' },
  { href: url('/ciclo-das-quintas/'), label: 'Ciclo das quintas', note: 'Armaduras, relativas e acordes vizinhos de cada tom.' },
  { href: url('/transpositor/'), label: 'Transpositor', note: 'Troque o tom de uma cifra e veja onde pôr o capotraste.' },
  { href: url('/escalas/'), label: 'Escalas', note: 'Pentatônica, blues, maior e menor no braço inteiro.' },
  { href: url('/intervalos/'), label: 'Intervalos', note: 'Do semitom à oitava, com som e músicas de referência.' },
  { href: url('/tecnicas/'), label: 'Técnicas', note: 'Palm mute, bend, slide e mais, com tab que toca.' },
  { href: url('/blues/'), label: 'Blues', note: '12 compassos, shuffle e as músicas para começar.' },
  { href: url('/gerador-de-riff/'), label: 'Gerador de riff', note: 'Riffs com tab e som, no tom e na escala que você escolher.' },
  { href: url('/ouvido/'), label: 'Treino de ouvido', note: 'Reconheça intervalos e acordes pelo som.' },
  { href: url('/treinador-de-notas/'), label: 'Treinador de notas', note: 'A nota aparece, você toca e o microfone confere.' },
];

type DayChordData = (typeof DAY_CHORDS)[number];
const chordOfDay = (today: Date): DayChordData => pickOfDay(DAY_CHORDS, today) ?? DAY_CHORDS[0]!;

const CHORD_PLAYING = 'acorde-do-dia';

/**
 * Acorde e riff juntos, em tons diferentes, só confundem: o último pedido cala o outro, mesmo que
 * ainda esteja carregando. Trocar a digitação não cala nada. Devolve o `onPlay` do acorde.
 */
function useChordOrRiff(): () => AbortSignal {
  const sound = useRef(new AbortController());
  useEffect(
    () =>
      $tabPlaying.listen((playing) => {
        if (playing === null || playing === CHORD_PLAYING) return;
        sound.current.abort();
        sound.current = new AbortController();
      }),
    [],
  );
  return () => {
    $tabPlaying.set(CHORD_PLAYING);
    return sound.current.signal;
  };
}

/** Todo mundo ouve um acorde logo na home, na primeira visita e nas seguintes. */
function DayChord({ chord, className, children }: { chord: DayChordData; className?: string; children?: ReactNode }) {
  const onPlay = useChordOrRiff();
  return (
    <section className={className ?? styles.day} aria-labelledby="dia-titulo">
      <h2 id="dia-titulo" className={styles.cardTitle}>
        Acorde do dia
      </h2>
      <ChordCard root={parseNote(chord.root)!} quality={chord.quality} tuning={PADRAO} onPlay={onPlay} />
      {children}
    </section>
  );
}

/** No painel vira um cartão como os outros; na primeira visita fecha a página com o filete. */
function Preferences({ card = false }: { card?: boolean }) {
  return (
    <section
      className={card ? `${styles.card} ${styles.prefsCard}` : styles.prefs}
      aria-labelledby="prefs-titulo"
    >
      <div className={styles.prefsHead}>
        <h2 id="prefs-titulo" className={card ? styles.cardTitle : styles.h2}>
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

function ContinueCard({ levels, progress }: { levels: PanelLevel[]; progress: Progress }) {
  const target = continueTarget(progress, levels);
  const done = nextTrailStep(levels, progress).kind === 'done';
  return (
    <section className={`${styles.card} ${styles.cont}`} aria-labelledby="continuar-titulo">
      <h2 id="continuar-titulo" className={styles.cardTitle}>
        Continuar de onde parei
      </h2>
      {target ? (
        <a className={styles.big} href={url(target.path)}>
          {target.title}
        </a>
      ) : (
        <a className={styles.big} href={url(done ? '/trilha/' : '/trilha/0/')}>
          {done ? 'Rever a trilha' : 'Comece pela trilha'}
        </a>
      )}
    </section>
  );
}

function TrailCard({ levels, progress }: { levels: PanelLevel[]; progress: Progress }) {
  const step = nextTrailStep(levels, progress);
  const criteria =
    step.kind === 'next'
      ? (levels.find((l) => l.level === step.level)?.tracks ?? []).map((t) => t.criterion)
      : [];
  return (
    <section className={`${styles.card} ${styles.next}`} aria-labelledby="trilha-titulo">
      <h2 id="trilha-titulo" className={styles.cardTitle}>
        {step.kind === 'next' ? 'Próximo passo da trilha' : 'Trilha completa'}
      </h2>
      {step.kind === 'next' ? (
        <>
          <p className={styles.levelName}>
            Nível {step.level}: {step.levelName}
          </p>
          <LevelProgress criteria={criteria} />
          <p className={styles.criterion}>
            {step.trackLabel}: {step.criterionText}
          </p>
          <a className={styles.cardLink} href={url(step.path)}>
            Abrir o nível {step.level}
          </a>
        </>
      ) : (
        <>
          <p className={styles.criterion}>
            {trailDoneText(levels.length)}
          </p>
          <a className={styles.cardLink} href={url('/musicas/')}>
            Músicas
          </a>
        </>
      )}
      <div className={styles.practice}>
        <a className={styles.training} href={url('/treino/')}>
          Treino de hoje
        </a>
        <a className={styles.cardLink} href={url('/diario/')}>
          Diário de treino
        </a>
      </div>
    </section>
  );
}

function DaySong({ songs, chord, today }: { songs: PanelSong[]; chord: DayChordData; today: Date }) {
  const inKey = songForChord(songs, chord.symbol, today);
  const song = inKey ?? songOfDay(songs, today);
  if (!song) return null;
  const tonic = notePt(parseNote(chord.root)!);
  return (
    <div className={styles.song}>
      <h3 className={styles.songTitle}>{inKey ? 'Para tocar depois' : 'Música do dia'}</h3>
      <a className={styles.songLink} href={url(song.path)}>
        <span className={styles.songName}>{song.title}</span>
        <span className={styles.songArtist}>{song.artist}</span>
      </a>
      {inKey && (
        // `E` na ficha vale também para blues e dupla harmônica: "Mi maior" seria falso em algumas
        <p className={styles.songKey}>
          {chord.quality === 'menor'
            ? `No tom de ${tonic} menor, o acorde de hoje.`
            : `No tom de ${tonic}, a nota principal do acorde de hoje.`}
        </p>
      )}
    </div>
  );
}

/** O mesmo riff que o link abre no gerador, com o mesmo som. */
function DayRiff({ today }: { today: Date }) {
  const { tuning: savedTuning } = useSettings();
  const [{ options, riff, respelled }] = useState(() => {
    const options = riffOfDay(today);
    const riff = generateRiff(options);
    const steps = tabSteps(parseTab(riff.src, PADRAO.strings.length), PADRAO);
    return { options, riff, respelled: respelledNotes(options, steps) };
  });
  const title = `Riff em ${scaleTitle(options.tonic, options.scale)}`;
  const note = 'O som mostra as notas e o ritmo.';
  return (
    <section className={`${styles.card} ${styles.riffCard}`} aria-labelledby="riff-titulo">
      <h2 id="riff-titulo" className={styles.cardTitle}>
        Riff do dia
      </h2>
      <h3 className={styles.riffTitle}>{title}</h3>
      {savedTuning !== options.tuning && (
        <p className={styles.riffTuning}>
          Este riff usa a afinação {PADRAO.name}. A dos seus Ajustes é {getTuning(savedTuning)!.name}.
        </p>
      )}
      <Tab
        src={riff.src}
        tuning={options.tuning}
        bpm={options.bpm}
        subdivision={riff.subdivision}
        caption={title}
        note={
          respelled.length > 0
            ? `${note} A tab em texto escreve ${new Intl.ListFormat('pt-BR').format(respelled)}: é o mesmo som.`
            : note
        }
        loop
        muteRests
        iosHint={false} // o cartão do acorde, na mesma página, já avisa
      />
      <a className={styles.cardLink} href={url(`/gerador-de-riff/${riffSearch(options)}`)}>
        Abrir no gerador
      </a>
    </section>
  );
}

function Shortcuts() {
  return (
    <section className={`${styles.card} ${styles.tools}`} aria-labelledby="ferramentas-titulo">
      <h2 id="ferramentas-titulo" className={styles.cardTitle}>
        Ferramentas
      </h2>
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
    </section>
  );
}

export interface FirstVisitProps {
  /** Só os níveis publicados. */
  levels: PanelLevel[];
  /** Só as músicas verificadas, já ordenadas. */
  songs: PanelSong[];
}

/**
 * Ilha da home. Decide uma vez, ao montar, entre a apresentação seguida do acorde do dia
 * (primeira visita: nenhuma chave `sup:*` salva) e o painel de estudo em grade (visitas
 * seguintes: continuar, próximo passo da trilha, acorde, música e riff do dia, ferramentas e
 * preferências). A decisão não muda no meio da visita, mesmo que o usuário troque o tema (o que
 * grava uma chave).
 */
export function FirstVisit({ levels, songs }: FirstVisitProps) {
  const [first] = useState(isFirstVisit);
  // decidido ao montar: acorde, música e riff não trocam no meio da visita se passar da meia-noite
  const [today] = useState(() => new Date());
  const chord = chordOfDay(today);
  const progress = useStore($progress);

  if (!first) {
    return (
      <div className={styles.panel}>
        <ContinueCard levels={levels} progress={progress} />
        <TrailCard levels={levels} progress={progress} />
        <DayChord chord={chord} className={`${styles.card} ${styles.dayCard}`}>
          <DaySong songs={songs} chord={chord} today={today} />
        </DayChord>
        <DayRiff today={today} />
        <Shortcuts />
        <Preferences card />
      </div>
    );
  }

  return (
    <div className={styles.home}>
      <section className={styles.welcome} aria-labelledby="oque-titulo">
        <h2 id="oque-titulo" className={styles.h2}>
          O que é o Shut Up &amp; Play
        </h2>
        {/* antes do texto: no celular, com a guitarra no topo, o botão sairia da primeira tela */}
        <a className={styles.start} href={url('/trilha/0/')}>
          Comece aqui
        </a>
        <p className={styles.about}>
          Um lugar para aprender guitarra tocando. Acordes com diagrama e som em várias afinações, uma trilha
          de estudo em níveis curtos e músicas de verdade para praticar desde a primeira semana. Tudo grátis,
          sem cadastro.
        </p>
        <div className={styles.actions}>
          <a className={styles.skip} href={url('/acordes/')}>
            Já toco, quero ir direto para as ferramentas
          </a>
          <a className={styles.skip} href={url('/musicas/')}>
            Ver músicas para tocar
          </a>
        </div>
      </section>
      <DayChord chord={chord} />
      <Preferences />
    </div>
  );
}

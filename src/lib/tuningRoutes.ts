import { TUNINGS, TUNING_IDS, type TuningId } from '../theory';
import { url } from './url';

export function tuningPath(id: TuningId): string {
  return url(`/afinacoes/${id}/`);
}

export function tuningStaticPaths(): {
  params: { id: string };
  props: { tuningId: TuningId; alias: boolean };
}[] {
  const canonical = TUNING_IDS.map((id) => ({
    params: { id: id as string },
    props: { tuningId: id, alias: false },
  }));
  const aliases = TUNINGS.flatMap((t) =>
    t.aliases.map((a) => ({
      params: { id: a },
      props: { tuningId: t.id, alias: true },
    })),
  );
  return [...canonical, ...aliases];
}

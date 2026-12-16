import { useStore } from '@nanostores/react';
import { $settings, DEFAULT_SETTINGS, type Settings } from '../../stores/settings';

const serverSettings = () => DEFAULT_SETTINGS;

/**
 * As preferências salvas, para usar em qualquer ilha no lugar de `useStore($settings)`.
 *
 * O HTML do servidor sai com os padrões. Numa ilha renderizada lá (`client:load`, `client:visible`),
 * hidratar já com as salvas dá o erro #418 ou, se só muda um atributo, deixa o desenho antigo sem
 * avisar. Aqui a hidratação parte dos padrões e o React troca pelas salvas logo em seguida.
 * Em `client:only` não há hidratação: já começa com as salvas.
 */
export function useSettings(): Settings {
  return useStore($settings, { ssr: serverSettings });
}

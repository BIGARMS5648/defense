import { browserStore, type Store } from './meta/save';
/** 데스크톱 앱(Electron)이 preload에서 심어 주는 다리. 브라우저에는 없다. */
interface Bridge { load(): Promise<string | null>; save(t: string): Promise<void>; quit(): void; fullscreen(on: boolean): void; achieve(id: string): void; lang: string }
const bridge = (globalThis as { desktop?: Bridge }).desktop;
export const platform = {
  desktop: !!bridge, store: (bridge ? { load: () => bridge.load(), save: (t: string) => bridge.save(t) } : browserStore) as Store,
  quit: (): void => bridge?.quit(), achieve: (id: string): void => bridge?.achieve(id), lang: (): 'ko' | 'en' => ((bridge?.lang ?? navigator.language ?? 'ko').startsWith('ko') ? 'ko' : 'en'),
  fullscreen: (on: boolean): void => { if (bridge) bridge.fullscreen(on); else if (on) void document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) void document.exitFullscreen(); },
};

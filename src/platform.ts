// Everything that differs between a browser tab and the Steam build lives behind this file.
import { webStore, type Store } from './meta/save';
interface Bridge { read(slot: string): string | null; write(slot: string, v: string): boolean; achieve(id: string): void; presence(s: string): void; quit(): void; fullscreen(on: boolean): void; steam: boolean; lang?: string }
const bridge = (globalThis as unknown as { bremen?: Bridge }).bremen;
export const isDesktop = !!bridge;
export const store: Store = bridge ? { read: s => bridge.read(s), write: (s, v) => bridge.write(s, v) } : webStore;
export const achieve = (id: string) => bridge?.achieve(id);
export const presence = (s: string) => bridge?.presence(s);
export const quit = () => bridge?.quit();
export const systemLang = (): 'ko' | 'en' => { const l = bridge?.lang ?? navigator.language ?? 'ko'; return /^ko/i.test(l) ? 'ko' : 'en'; };
export const fullscreen = (on: boolean) => { if (bridge) bridge.fullscreen(on); else if (on) void document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) void document.exitFullscreen(); };

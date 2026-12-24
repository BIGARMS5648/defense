/** 소리. 파일이 준비되기 전에는 조용히 넘어간다. */
export interface AudioLike { sfx(name: string, o?: { vol?: number; rate?: number; pan?: number }): void; music(name: string | null): void; setVolume(music: number, sfx: number): void; duck(on: boolean): void; intensity(n: number): void; unlock(): void }
export const audio: AudioLike = { sfx: () => {}, music: () => {}, setVolume: () => {}, duck: () => {}, intensity: () => {}, unlock: () => {} };

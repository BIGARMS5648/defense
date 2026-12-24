import type { L } from '../core/i18n';
/** 지역마다 하나씩 있는 날씨. 첫 지역에는 없다. 판 위의 칸에 일이 생기므로 용병을 옮길 이유가 된다. */
export type WeatherId = 'sand' | 'fog' | 'icicle' | 'wisp' | 'lava';
export interface WeatherDef { id: WeatherId; name: L; desc: L; tip: L; icon: string; color: string; warn: number; dur: number; at: number[]; cells: number; good?: boolean }
export const WEATHER_V = { sandRange: 0.3, sandSlow: 0.2, fogSpd: 0.45, wispAtk: 0.35, wispSkill: 3, icicle: 4 };
const V = WEATHER_V, p = (x: number): string => `${Math.round(x * 100)}%`;
export const WEATHER: Record<WeatherId, WeatherDef> = {
  sand: { id: 'sand', name: ['모래바람', 'Sandstorm'], desc: [`멀리 쏘는 용병의 사거리 -${p(V.sandRange)}, 괴물도 ${p(V.sandSlow)} 느려진다.`, `Ranged mercenaries lose ${p(V.sandRange)} range. Monsters slow by ${p(V.sandSlow)} too.`], tip: ['모래바람이 불면 멀리 못 쏜다. 사거리가 짧은 용병을 앞줄로 옮긴다.', 'Sand cuts your range. Move short-range mercenaries to the front.'], icon: 'dust-cloud', color: '#e0a04a', warn: 1.5, dur: 10, at: [6], cells: 0 },
  fog: { id: 'fog', name: ['독안개', 'Toxic Fog'], desc: [`안개가 낀 칸의 용병은 공격 속도 -${p(V.fogSpd)}. 다른 칸으로 옮기면 된다.`, `Mercenaries in fogged tiles lose ${p(V.fogSpd)} attack speed. Move them out.`], tip: ['안개가 낀 칸에서는 느려진다. 센 용병부터 다른 칸으로 옮긴다.', 'Fogged tiles slow attacks. Move your strongest mercenaries first.'], icon: 'fog', color: '#a96bc9', warn: 1.5, dur: 15, at: [3], cells: 4 },
  icicle: { id: 'icicle', name: ['고드름', 'Falling Icicles'], desc: [`표시된 칸에 고드름이 떨어진다. 맞은 용병은 ${V.icicle}초 동안 언다.`, `Icicles drop on marked tiles and freeze whoever stands there for ${V.icicle}s.`], tip: ['빨간 칸에 고드름이 떨어진다. 떨어지기 전에 비워 둔다.', 'Icicles hit the red tiles. Clear them before they land.'], icon: 'icicles-aura', color: '#6cc2f2', warn: 3.4, dur: 0.1, at: [5, 14], cells: 3 },
  wisp: { id: 'wisp', name: ['도깨비불', "Will-o'-the-Wisp"], desc: [`불빛이 앉은 칸의 용병은 공격력 +${p(V.wispAtk)}, 스킬이 ${V.wispSkill}배 빨리 찬다.`, `Mercenaries on lit tiles gain +${p(V.wispAtk)} attack and charge skills ${V.wispSkill}x faster.`], tip: ['도깨비불은 우리 편이다. 불빛이 앉은 칸에 센 용병을 세운다.', 'Wisps are on our side. Put strong mercenaries on the lit tiles.'], icon: 'candle-flame', color: '#7be0b4', warn: 1.2, dur: 16, at: [3], cells: 2, good: true },
  lava: { id: 'lava', name: ['용암 분출', 'Lava Vent'], desc: ['표시된 칸에서 용암이 솟는다. 식을 때까지 그 칸에서는 싸우지 못한다.', 'Lava erupts on marked tiles. Nobody can fight there until it cools.'], tip: ['용암이 솟는 칸을 비운다. 식을 때까지 그 칸에서는 못 싸운다.', 'Clear the tiles where lava rises. Nobody can fight there until it cools.'], icon: 'lava', color: '#ff6a2a', warn: 3.4, dur: 9, at: [6], cells: 3 },
};
export const REGION_WEATHER: (WeatherId | null)[] = [null, 'sand', 'fog', 'icicle', 'wisp', 'lava'];

/** 사람 모양의 자세와, 휘두르는 동작에서 칼이 닿는 순간 */
interface Stance { idle: string; walk: string; run: string; atk: string[]; cast: string }
const S = (idle: string, walk: string, run: string, atk: string, cast: string): Stance => ({ idle, walk, run, atk: atk.split(' '), cast });
const STANCES: Record<string, Stance> = {
  shield: S('i_shield', 'w_shield', 'w_jog', 'a_slash a_cut a_bash', 'a_sweep'), sword: S('i_sword', 'w_sword', 'w_run', 'a_slash a_back a_cut', 'a_sweep'), two: S('i_two', 'w_two', 'w_jog', 'a_chop a_sweep', 'a_spin'), spear: S('i_spear', 'w_staff', 'w_jog', 'a_stab', 'a_sweep'),
  bow: S('i_bow', 'w_walk', 'w_run', 'a_bow', 'a_bow'), gun: S('i_gun', 'w_gun', 'w_jog', 'a_gun', 'a_gun'), staff: S('i_staff', 'w_staff', 'w_jog', 'a_cast', 'a_raise'), hands: S('i_stand', 'w_walk', 'w_run', 'a_throw', 'a_cast'), dual: S('i_sword', 'w_jog', 'w_run', 'a_cut a_back a_hook', 'a_spin'), throw: S('i_stand', 'w_walk', 'w_run', 'a_throw', 'a_throw'), staffhit: S('i_staff', 'w_staff', 'w_jog', 'a_sweep a_chop', 'a_raise'),
  corpse: S('i_zombie', 'w_zombie', 'w_zombie', 'a_scratch', 'a_raise'), sneak: S('i_sword', 'w_crouch', 'w_run', 'a_cut a_back', 'a_spin'), mob: S('i_sword', 'w_jog', 'w_run', 'a_cut a_slash', 'a_sweep'),
};
const WHO: Record<string, string> = Object.fromEntries(Object.entries({
  shield: 'oathblade bulwark tollkeeper hornshield boneshield inquisitor deserter chainwarden', sword: 'goldenjudge traitor nightduke', two: 'griefaxe deathguard reaper bloodknight templar lionking headsman stormjarl hollow brute frostjarl madking', spear: 'halberdier', bow: 'longeye stinger gravebow seraph', gun: 'bountyhunter oilbolt crossbowman',
  staff: 'embermage frostwitch stormcaller herbalist cursebinder hexen voidcantor sister exorcist bonesovereign wildmother wyrmpriest saint confessor hpriest necromancer warlock archbishop horngod necrolord', staffhit: 'standard gravekeeper bannerman', dual: 'cutpurse wolfpelt flagellant', throw: 'powderman fence plague blackhand cinder', corpse: 'plaguebearer penitent', sneak: 'nightblade', mob: 'raider cultist zealot',
}).flatMap(([k, v]) => v.split(' ').map((id) => [id, k])));
export const stance = (model: string): Stance | null => (WHO[model] ? STANCES[WHO[model]] : null);
/** [닿는 순간, 볼 만한 동작이 끝나는 순간] (초). tools/forge가 구운 동작에서 재었다. */
export const STRIKE: Record<string, [number, number]> = { a_slash: [0.38, 1.1], a_cut: [0.22, 0.85], a_back: [0.24, 0.9], a_chop: [0.48, 0.85], a_sweep: [0.5, 1], a_stab: [0.3, 0.75], a_bow: [0.08, 0.95], a_gun: [0.22, 0.7], a_cast: [0.5, 1], a_raise: [0.7, 1.2], a_throw: [0.3, 1], a_bash: [0.45, 0.85], a_scratch: [0.55, 1.2], a_hook: [0.17, 0.75], a_spin: [0.34, 0.78] };
/** 짐승의 공격이 닿는 순간 */
const BITE: Record<string, [number, number]> = { spider: [0.55, 1.2], troll: [0.68, 1.6], frosttroll: [0.55, 1.5], zombie: [0.5, 1], bloater: [0.55, 1.5], burnt: [0.26, 0.9], orc: [0.45, 1.5], gargoyle: [0.55, 1.5], goblin: [0.47, 1.4], ghoul: [0.4, 0.95], wraith: [0.55, 1.5], eye: [1.1, 1.6], insect: [0.13, 0.9], worm: [0.33, 0.8], bloodgolem: [0.55, 1.5], werewolf: [0.47, 1], blob: [0.55, 1.5], mummy: [0.55, 1.5], orcchief: [0.93, 1.9], skeleton: [0.25, 1.1], squid: [0.41, 1.6], dragonred: [0.92, 2.2], dragon: [1, 1.9] };
export const bite = (model: string, dur: number): [number, number] => BITE[model] ?? [dur * 0.4, dur];

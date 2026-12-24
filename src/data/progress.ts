import { STAGES } from './stages';
export const START_PETS = ['cat', 'dog', 'chick'];
/** Pets the player owns after clearing the first `cleared` stages. */
export const petsAt = (cleared: number) => [...START_PETS, ...STAGES.slice(0, cleared).map(s => s.pet).filter((p): p is string => !!p)];
export const deckSlots = (cleared: number) => cleared >= 30 ? 8 : cleared >= 15 ? 7 : cleared >= 5 ? 6 : 5;
export const maestroSlots = (cleared: number) => cleared >= 20 ? 3 : cleared >= 8 ? 2 : 1;
export const relicSlots = (cleared: number) => Math.min(5, 1 + Math.floor(cleared / 12));

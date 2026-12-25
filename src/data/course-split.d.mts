import type { Unit } from './course';
export function parseExt(src: string): Unit[];
export function outline(units: Unit[]): Unit[];
export function fillUnits(course: Unit[], full: Unit[]): void;

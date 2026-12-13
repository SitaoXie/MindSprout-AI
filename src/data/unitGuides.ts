import type { UnitPedagogicalGuide } from '../types/learning';
import { UNIT_GUIDES_PART_1 } from './unitGuidesPart1';
import { UNIT_GUIDES_PART_2 } from './unitGuidesPart2';

export const UNIT_GUIDES: Record<string, UnitPedagogicalGuide> = {
  ...UNIT_GUIDES_PART_1,
  ...UNIT_GUIDES_PART_2,
};

export function getUnitGuide(unitId: string): UnitPedagogicalGuide | undefined {
  return UNIT_GUIDES[unitId];
}

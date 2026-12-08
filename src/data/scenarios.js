import { CORE_SCENARIOS } from './scenariosCore.js';
import { EXPANSION_SCENARIOS } from './scenariosExpansion.js';
import { OVERLAY_SCENARIOS } from './scenariosOverlay.js';

export const BUILTIN_SCENARIOS = [
  ...CORE_SCENARIOS,
  ...OVERLAY_SCENARIOS,
  ...EXPANSION_SCENARIOS,
];

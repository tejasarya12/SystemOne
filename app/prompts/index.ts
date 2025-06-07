import { AUTO_PROMPT } from './auto';
import { FLOWCHART_PROMPT } from './flowchart';
import { SEQUENCE_PROMPT } from './sequence';
import { ENTITY_RELATIONSHIP_PROMPT } from './entity-relationship';
import { CLOUD_ARCHITECTURE_PROMPT } from './cloud-architecture';

export const SYSTEM_PROMPTS = {
  auto: AUTO_PROMPT,
  flowchart: FLOWCHART_PROMPT,
  sequence: SEQUENCE_PROMPT,
  "entity-relationship": ENTITY_RELATIONSHIP_PROMPT,
  "cloud-architecture": CLOUD_ARCHITECTURE_PROMPT,
};

export {
  AUTO_PROMPT,
  FLOWCHART_PROMPT,
  SEQUENCE_PROMPT,
  ENTITY_RELATIONSHIP_PROMPT,
  CLOUD_ARCHITECTURE_PROMPT,
}; 
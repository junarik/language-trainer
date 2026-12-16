import { exercisePromptSections } from './aiPrompts.js';
import { QUESTION_TYPES, ANSWER_MECHANICS } from './trainingPromptModules.js';
import { createTrainingPurposePreview, splitTrainingPrompt, splitTrainingReviewPrompt, TRAINING_PROMPT_KINDS } from './trainingPromptPreview.js';
import { promptPurposes, reviewSections } from './promptReview.js';

// The tree describes ownership, not a second set of instructions. Section
// fragments come from the production composer; independent prompts and
// extensions come from their real builders via synthetic previews.
const BASE_SUBGROUPS = [
  { id: 'general', label: 'General Instructions', sections: ['ROLE & LANGUAGE', 'WORD MEANING & USAGE'] },
  { id: 'input', label: 'Input JSON', sections: ['INPUT PROCESSING', 'WORD PROPERTIES', 'QUESTION TYPE SELECTION', 'ANSWER TYPE SELECTION'] },
  { id: 'output', label: 'Output JSON', sections: ['OUTPUT FORMAT', 'QUESTION REQUIREMENTS', 'ANSWER REQUIREMENTS'] }
];
const GROUPS = [
  { id: 'base', label: 'Base Exercise Prompt', detail: 'Shared by all exercise generation modes' },
  { id: 'types', label: 'Question Types', detail: 'Inherited when the question type is used', modules: Object.entries(QUESTION_TYPES).map(([id, type]) => [id, type.label]) },
  { id: 'mechanics', label: 'Answer Mechanics', detail: 'Inherited when the answer mechanic is used', modules: Object.entries(ANSWER_MECHANICS).map(([id, mechanic]) => [id, mechanic.label]) },
  { id: 'extensions', label: 'Extensions', detail: 'Additional instructions on top of the base', modules: [
    ['gold', 'Gold Challenge']
  ] },
  { id: 'independent', label: 'Independent Prompts', detail: 'Separate tasks that do not inherit exercise instructions', modules: [
    ['image', 'Image Extraction'], ['word-followup', 'Word Follow-up']
  ] }
];

export function createTrainingPromptArchitecture(language, presets = { new: {}, written: {} }) {
  const nodes = new Map();
  let inputExample, outputExample;
  function collect(owner, title, body, context, purpose) {
    // Review response instructions here as well; variable JSON samples stay in the full prompt.
    if (owner === 'response-contract') owner = 'base';
    const section = title.split(' — ')[0];
    const id = owner === 'base' ? `base:${section}` : owner;
    const blocks = reviewSections([{ id, title, body }])[0].blocks.filter(block => !block.sample);
    if (!blocks.length) return; // Do not create a module for request/response payloads.
    if (!nodes.has(id)) nodes.set(id, { id, title: owner === 'base' ? section : '', blocks: [], byText: new Map() });
    const node = nodes.get(id);
    for (const block of blocks) {
      let entry = node.byText.get(block.text);
      if (!entry) {
        entry = { ...block, id: `${id}:${node.blocks.length}`, section, contexts: [], purposes: [] };
        node.byText.set(block.text, entry);
        node.blocks.push(entry);
      }
      if (context && !entry.contexts.includes(context)) entry.contexts.push(context);
      if (purpose && !entry.purposes.includes(purpose)) entry.purposes.push(purpose);
    }
  }
  for (const { id, label } of promptPurposes(TRAINING_PROMPT_KINDS)) {
    const owner = id.split(':')[0];
    const written = id === 'written' || id.endsWith(':written');
    for (const type of written ? ['gap', 'definition', 'mixed'] : [null]) {
      const preview = createTrainingPurposePreview(id, language, type ? {
        ...presets, written: { ...presets.written, type }
      } : presets);
      const context = type ? `${label} (${type})` : label;
      if (id === 'standard') outputExample = preview.outputExample;
      if (preview.request) {
        for (const { title, fragments } of exercisePromptSections(preview.request)) {
          // Display the real synthetic Standard Practice payload separately from reviewable instructions.
          if (id === 'standard' && title === 'INPUT DATA') {
            inputExample = fragments.map(fragment => fragment.text).join('\n\n');
          }
          for (const { module, text } of fragments) collect(module, title, text, context, id);
        }
        if (owner === 'gold') {
          const extension = splitTrainingPrompt(preview.prompt).at(-1);
          collect(owner, extension.title, extension.body, context, id);
        }
      } else {
        for (const section of splitTrainingReviewPrompt(preview.prompt)) collect(owner, section.title, section.body, context, id);
      }
    }
  }
  const baseItems = [...nodes.values()].filter(node => node.id.startsWith('base:'));
  const publicNode = ({ byText, ...node }, label = node.title.toLowerCase().replace(/^./, c => c.toUpperCase())) => ({ ...node, title: label });
  return GROUPS.map(({ modules, ...group }) => {
    if (modules) return { ...group, items: modules.map(([id, label]) => publicNode(nodes.get(id), label)) };
    const subgroups = BASE_SUBGROUPS.map(({ sections, ...subgroup }) => ({ ...subgroup,
      items: [
        ...sections.map(section => publicNode(baseItems.find(node => node.id === `base:${section}`))),
        ...(subgroup.id === 'input' ? [{ id: 'preview:input-data', title: 'Illustrative INPUT DATA', blocks: [], inputExample }] : []),
        ...(subgroup.id === 'output' ? [{ id: 'preview:output-data', title: 'Illustrative OUTPUT JSON', blocks: [], outputExample }] : [])
      ]
    }));
    return { ...group, subgroups, items: subgroups.flatMap(subgroup => subgroup.items) };
  });
}

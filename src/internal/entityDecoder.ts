/**
 * Shared `context.data` key used by `htmlEntities` and `htmlEntitiesLite`
 * (Phase 2, priority 0) to register a raw HTML entity decoder for opt-in
 * standalone parsers such as `commonmarkSpec` without statically bundling
 * the 2,125-entry HTML5 entity table.
 */
export const ENTITY_DECODER_KEY = Symbol.for('tinymarkdown.entityDecoder');

export type EntityDecoderFn = (text: string) => string;

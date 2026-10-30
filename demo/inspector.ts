import type { BlockHook, Hook, IRTuple, ParserInstance, ParserResult, Plugin, RenderHook } from '../src/types';
import { tinyMarkdown } from '../src/engine';

export interface IRSnapshot {
  id: string;
  name: string;
  description: string;
  ir?: IRTuple[];
  html?: string;
}

export interface NamedPlugin {
  name: string;
  plugin: Plugin;
  enabled: boolean;
}

export interface InspectionResult {
  result: ParserResult;
  snapshots: IRSnapshot[];
  html: string;
  ir: readonly IRTuple[];
}

/**
 * Creates an instrumented parser wrapper that captures the intermediate representation (IR)
 * and serialized HTML after each pipeline phase, without altering the core engine.
 */
export function createInspectorParser(
  enabledPlugins: { name: string; plugin: Plugin }[]
): {
  parse: (input: string) => InspectionResult;
} {
  return {
    parse(input: string): InspectionResult {
      const snapshots: IRSnapshot[] = [];
      const renderSnapshots: IRSnapshot[] = [];
      let preRenderHtml = '';

      // Hook 1: Capture Phase 1 Initial Block Partitioning (before any block hook runs)
      const capturePhase1: BlockHook = {
        phase: 'block',
        priority: -9999,
        transform: (blocks) => {
          snapshots.push({
            id: 'phase-1',
            name: 'Phase 1: Initial Partitioning',
            description: 'Paragraph tuples partitioned by double newlines prior to any block transforms',
            ir: JSON.parse(JSON.stringify(blocks)),
          });
          return blocks;
        },
      };

      // Wrap block hooks and render hooks of each enabled plugin
      const instrumentedPlugins: Plugin[] = [
        [capturePhase1],
      ];

      for (const { name, plugin } of enabledPlugins) {
        const wrappedHooks: Hook[] = plugin.map((hook): Hook => {
          if (hook.phase === 'block') {
            return {
              ...hook,
              transform: (blocks, context) => {
                const transformed = hook.transform(blocks, context);
                snapshots.push({
                  id: `block-${name.toLowerCase()}`,
                  name: `Phase 2: After ${name}`,
                  description: `IR state following ${name} block transformation (priority ${hook.priority})`,
                  ir: JSON.parse(JSON.stringify(transformed)),
                });
                return transformed;
              },
            };
          }

          if (hook.phase === 'render') {
            return {
              ...hook,
              transform: (html, context) => {
                const transformed = hook.transform(html, context);
                renderSnapshots.push({
                  id: `render-${name.toLowerCase()}`,
                  name: `Phase 6b: After ${name} Render Hook`,
                  description: `HTML post-processing applied by ${name} (priority ${hook.priority})`,
                  html: transformed,
                });
                return transformed;
              },
            };
          }

          return hook;
        });

        instrumentedPlugins.push(wrappedHooks);
      }

      // Hook 3: Capture Phase 2 Completion (after all block hooks have executed)
      const capturePhase2Complete: BlockHook = {
        phase: 'block',
        priority: 9999,
        transform: (blocks) => {
          snapshots.push({
            id: 'phase-2-complete',
            name: 'Phase 2 Complete: Block IR',
            description: 'All block transforms executed, prior to inline phase and base escaping',
            ir: JSON.parse(JSON.stringify(blocks)),
          });
          return blocks;
        },
      };

      // Hook 4: Capture Phase 6 Initial HTML (before any render hooks execute)
      const capturePhase6Initial: RenderHook = {
        phase: 'render',
        priority: -9999,
        transform: (html) => {
          preRenderHtml = html;
          return html;
        },
      };

      instrumentedPlugins.push([capturePhase2Complete, capturePhase6Initial]);

      // Instantiate parser with instrumented plugins
      const parser: ParserInstance = tinyMarkdown(...instrumentedPlugins);
      const result = parser(input);
      const finalHtml = result.html();

      // Snapshot: Phase 5 Final IR
      snapshots.push({
        id: 'phase-5-final-ir',
        name: 'Phase 5: Final IR',
        description: 'Final Intermediate Representation with all inline hooks applied',
        ir: JSON.parse(JSON.stringify(result.ir)),
      });

      // Snapshot: Phase 6 Final Serialized HTML (prior to render hooks)
      snapshots.push({
        id: 'phase-6-html',
        name: 'Phase 6: Serialized HTML',
        description: 'Freshly serialized HTML after IR tag formatting and sentinel restoration',
        html: preRenderHtml || finalHtml,
      });

      // Snapshots: Phase 6b Render Hooks (post-processing transforms)
      for (const renderSnapshot of renderSnapshots) {
        snapshots.push(renderSnapshot);
      }

      return {
        result,
        snapshots,
        html: finalHtml,
        ir: result.ir,
      };
    },
  };
}

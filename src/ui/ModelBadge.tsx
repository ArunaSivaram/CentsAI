import type { LLMModel } from '../engine/types';
import { Badge } from './primitives';

export function LlmBadges({ model }: { model: LLMModel }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {model.class_example && <Badge variant="muted">class example</Badge>}
      {model.custom && <Badge variant="accent">custom</Badge>}
      {!model.custom && <Badge variant="muted">built-in</Badge>}
      {model.long_context && <Badge variant="muted">long-context tier</Badge>}
      {model.new_tokenizer && <Badge variant="muted">new tokenizer</Badge>}
    </div>
  );
}

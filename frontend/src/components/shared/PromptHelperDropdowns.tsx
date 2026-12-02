import type { GenerationNode } from '../../types/studio';
import { TextPromptIcon } from '../icons/StudioIcons';

export const PROMPT_STYLE_SUGGESTIONS: readonly string[] = [
  'Transform into a comic book illustration',
  'Restyle as an oil painting',
  'Restyle as a watercolor illustration',
  'Make it photorealistic studio photography',
  'Restyle as a clean 3D product render',
];

export function formatPromptSuggestionLabel(chip: string): string {
  return chip
    .replace('Transform into a ', '')
    .replace('Restyle as an ', '')
    .replace('Restyle as a ', '')
    .replace('Make it ', '');
}

export function getLatestSessionPrompts(nodes: GenerationNode[], limit = 10): string[] {
  return Array.from(
    new Set(
      nodes
        .filter(
          (n) =>
            (n.operation === 'generate' ||
              n.operation === 'text' ||
              n.operation === 'edit' ||
              n.operation === 'variation') &&
            n.prompt.trim().length > 0,
        )
        .map((n) => n.prompt.trim())
        .reverse(),
    ),
  ).slice(0, limit);
}

export interface PromptSuggestionsDropdownProps {
  disabled?: boolean;
  compact?: boolean;
  onSelect: (prompt: string) => void;
}

export function PromptSuggestionsDropdown({
  disabled = false,
  compact = false,
  onSelect,
}: PromptSuggestionsDropdownProps) {
  return (
    <select
      aria-label="Prompt suggestions"
      value=""
      disabled={disabled}
      onChange={(e) => {
        if (e.target.value) onSelect(e.target.value);
      }}
      className={
        compact
          ? 'nodrag w-full truncate rounded-btn border border-brand-border bg-brand-canvas/70 px-2 py-1 text-[11px] font-medium text-brand-ink focus:border-brand-petrol focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 [.node-petrol-surface_&]:border-white/80 [.node-petrol-surface_&]:bg-white'
          : 'w-full truncate rounded-btn border border-brand-border bg-brand-canvas/70 px-2.5 py-1.5 text-xs font-medium text-brand-ink focus:border-brand-petrol focus:outline-none disabled:cursor-not-allowed disabled:opacity-60'
      }
    >
      <option value="">Prompt suggestions...</option>
      {PROMPT_STYLE_SUGGESTIONS.map((chip) => (
        <option key={chip} value={chip}>
          {formatPromptSuggestionLabel(chip)}
        </option>
      ))}
    </select>
  );
}

export interface LatestPromptsDropdownProps {
  prompts: string[];
  disabled?: boolean;
  compact?: boolean;
  onSelect: (prompt: string) => void;
}

export function LatestPromptsDropdown({
  prompts,
  disabled = false,
  compact = false,
  onSelect,
}: LatestPromptsDropdownProps) {
  if (prompts.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5">
      <TextPromptIcon
        size={compact ? 13 : 14}
        className="shrink-0 text-brand-petrol [.node-petrol-surface_&]:text-white"
      />
      <select
        aria-label="Latest Prompts"
        value=""
        disabled={disabled}
        onChange={(e) => {
          if (e.target.value) onSelect(e.target.value);
        }}
        className={
          compact
            ? 'nodrag w-full truncate rounded-btn border border-brand-border bg-brand-canvas/70 px-2 py-1 text-[11px] font-medium text-brand-ink focus:border-brand-petrol focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 [.node-petrol-surface_&]:border-white/80 [.node-petrol-surface_&]:bg-white'
            : 'w-full truncate rounded-btn border border-brand-border bg-brand-canvas/70 px-2.5 py-1.5 text-xs font-medium text-brand-ink focus:border-brand-petrol focus:outline-none disabled:cursor-not-allowed disabled:opacity-60'
        }
      >
        <option value="">Latest Prompts ({prompts.length})...</option>
        {prompts.map((promptText, idx) => (
          <option key={idx} value={promptText}>
            {promptText.length > 65 ? `${promptText.slice(0, 65)}...` : promptText}
          </option>
        ))}
      </select>
    </div>
  );
}

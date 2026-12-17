export type AiCard =
  | { type: 'stats'; items: { label: string; value: string; delta?: string }[] }
  | { type: 'links'; items: { icon: string; title: string; subtitle: string; route: string }[] }
  | { type: 'actions'; items: { label: string; route?: string; kind: 'primary' | 'ghost' }[] }
  | { type: 'link'; label: string; route: string };

export type AiReply = { content: string; cards: AiCard[]; provider: string };

export type AiContext = {
  userId: number;
  history: { role: 'user' | 'assistant'; content: string }[];
};

/** Any AI backend (demo rules, Claude, others) implements this. */
export interface AiProvider {
  readonly name: string;
  reply(message: string, ctx: AiContext): Promise<AiReply>;
}

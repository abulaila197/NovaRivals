/** The games in Nova Rivals. Each has its own levels, rules, rival numbers and saved progress. */
export const GAME_IDS = ['moon-camp', 'star-links', 'fuel-up', 'meteor-slash', 'crystal-rush', 'sky-tower', 'power-grid', 'crew-route', 'jet-hop'] as const;
export type GameId = (typeof GAME_IDS)[number];
export const isGameId = (x: unknown): x is GameId => typeof x === 'string' && (GAME_IDS as readonly string[]).includes(x);

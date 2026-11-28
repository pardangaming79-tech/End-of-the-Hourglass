export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export const SceneKey = {
  Boot: 'Boot',
  Lobby: 'Lobby',
  Battle: 'Battle',
  Campaign: 'Campaign',
  Hero: 'Hero',
  City: 'City',
  Gacha: 'Gacha',
  Shop: 'Shop',
} as const;

export type SceneKeyType = (typeof SceneKey)[keyof typeof SceneKey];

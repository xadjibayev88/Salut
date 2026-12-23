// Sahifalardagi 3D buyumlar (tools/hud3d → public/hud). Bezak: yonidagi matn ma'noni aytadi, shuning uchun alt bo'sh.
export const ITEM_NAMES = ['coin', 'flame', 'flame-off', 'fish', 'bolt', 'umbrella', 'trophy', 'target', 'headphones', 'book', 'film', 'star', 'shield', 'check', 'medal', 'chat', 'compass', 'calendar', 'gift'] as const;
export type Item3DName = (typeof ITEM_NAMES)[number];

export const Item3D = ({ name, size = 40 }: { name: Item3DName; size?: number }) => (
  <img className="i3d" src={`./hud/${name}-1.webp`} alt="" width={size} height={size} draggable={false} decoding="async" />
);

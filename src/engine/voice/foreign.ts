// Ustozning gapida o'rganilayotgan tildagi so'zlarni topadi (jonli rejimda matn belgisiz keladi). Kuchli belgi — shu tilga xos harf yoki
// tanish so'z; kuchsiz so'zlar («le», «un», «et») faqat kuchli so'z yonida shu tilniki deb olinadi: o'zbekcha «un», «et» rangga kirmaydi.
export type Marker = (words: readonly string[]) => boolean[];

type Rule = { letters?: RegExp; strong?: string; weak?: string; start?: RegExp };
const FR: Rule = {
  letters: /[àâæçéèêëîïôœùûÿ]/i,
  start: /^(?:j|l|d|m|t|s|n|c|qu|jusqu|lorsqu|aujourd)['’][a-zà-ÿœ]/i,
  strong: "bonjour bonsoir bonne salut merci pardon oui je suis sont nous vous elle elles ils mon ton mes tes notre votre avec pour sans dans chez voudrais voudrait veux veut peux peut pouvez avez avoir être aller vais vas allez fais fait faire prends prendre mange manger bois boire parle parler parlez habite travaille travailler appelle comment combien pourquoi quand quel quelle quoi est-ce qu'est-ce rendez-vous s'il aussi très bien mal petit petite grand grande beaucoup jamais toujours aujourd'hui demain hier matin soir jour semaine mois année homme femme enfant famille maison ville rue gare train avion billet hôtel chambre pain eau lait vin thé fromage poulet poisson addition monsieur madame mademoiselle français française France Paris au revoir bientôt voici",
  weak: 'le la les un une des du de et est à au aux en on tu il ce cet cette ces ne pas plus que qui sur sous par mais ou où me te se y son sa ses ma ta bon heure heures euro euros café croissant menu table',
};

const clean = (w: string) => w.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');

export function marker(rule: Rule): Marker {
  const strong = new Set((rule.strong ?? '').toLowerCase().split(' ')), weak = new Set((rule.weak ?? '').split(' '));
  return (words) => {
    const bare = words.map(clean);
    const on = bare.map((w) => !!w && (!!rule.letters?.test(w) || !!rule.start?.test(w) || strong.has(w)));
    // Kuchsiz so'z qo'shnisi orqali bo'yaladi: chapdan o'ngga, keyin o'ngdan chapga. Gap tugagan joydan nariga o'tmaydi.
    const ends = (i: number) => /[.!?:;—–]["»”)]*$/.test(words[i]);
    for (let i = 1; i < on.length; i++) if (!on[i] && weak.has(bare[i]) && on[i - 1] && !ends(i - 1)) on[i] = true;
    for (let i = on.length - 2; i >= 0; i--) if (!on[i] && weak.has(bare[i]) && on[i + 1] && !ends(i)) on[i] = true;
    return on;
  };
}

export const french = marker(FR);

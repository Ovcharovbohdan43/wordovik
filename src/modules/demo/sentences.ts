/**
 * Three sentences of the bank for visitors without an account. Checked in the browser: no request, no cost.
 * The extra tiles are typical mistakes and never make a second right sentence.
 */
export const DEMO_SENTENCES = [
  {
    id: "past",
    tenseId: "past_simple",
    ru: "Вчера я купил новую куртку.",
    uk: "Вчора я купив нову куртку.",
    accepted: ["I bought a new jacket yesterday.", "Yesterday I bought a new jacket."],
    tiles: ["jacket", "have", "I", "yesterday", "a", "bought", "buy", "new"],
  },
  {
    id: "perfect",
    tenseId: "present_perfect",
    ru: "Она никогда не была в Лондоне.",
    uk: "Вона ніколи не була в Лондоні.",
    accepted: ["She has never been to London."],
    tiles: ["never", "was", "London", "She", "been", "is", "to", "has"],
  },
  {
    id: "continuous",
    tenseId: "present_continuous",
    ru: "Мы сейчас смотрим фильм.",
    uk: "Ми зараз дивимося фільм.",
    accepted: ["We are watching a film now.", "Now we are watching a film.", "We are now watching a film."],
    tiles: ["watch", "a", "now", "We", "film", "is", "are", "watching"],
  },
] as const;

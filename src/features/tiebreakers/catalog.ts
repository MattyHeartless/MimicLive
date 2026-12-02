export const games = [
  {
    name: "Piedra, papel o tijera",
    instructions:
      "A la cuenta de tres, elijan una figura. Jueguen hasta tener una sola persona ganadora.",
    max: 2,
  },
  {
    name: "Chinchanpú",
    instructions:
      "Digan «chin, chan, pú» y saquen piedra, papel o tijera. Si empatan, repitan.",
    max: 2,
  },
  {
    name: "Primera persona en reír pierde",
    instructions:
      "Hagan caras o sonidos. Quien se ría sale del desempate. La última persona gana.",
    max: Infinity,
  },
  {
    name: "Duelo de miradas",
    instructions: "Mírense a los ojos. Quien parpadee o se ría primero pierde.",
    max: 2,
  },
  {
    name: "Duelo de baile",
    instructions:
      "Cada persona tiene diez segundos para bailar. El público elige su favorita.",
    max: Infinity,
  },
  {
    name: "Adivinar un número",
    instructions:
      "La persona que dirige escribe un número del 1 al 100. Gana quien más se acerque.",
    max: Infinity,
  },
  {
    name: "Imitación libre de un animal",
    instructions:
      "Cada persona imita un animal distinto. El público elige la mejor imitación.",
    max: Infinity,
  },
  {
    name: "Duelo de sonidos improvisados",
    instructions:
      "Inventen un sonido por turnos. El público elige el más divertido.",
    max: Infinity,
  },
  {
    name: "Muerte súbita con un nuevo sonido",
    instructions:
      "La persona que dirige hace un sonido nuevo con la voz. Imítenlo por turnos; el público decide.",
    max: Infinity,
  },
];
export function suggestGame(count: number, previous?: string) {
  const pool = games.filter((g) => g.max >= count && g.name !== previous);
  return pool[Math.floor(Math.random() * pool.length)].name;
}

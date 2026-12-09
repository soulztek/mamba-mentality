/* Only quotes whose exact wording was checked against a primary or reputable source. */
export type Quote = {
  text: string;
  attribution: string;
  source: string;
};
/** One quote per day, in this order, repeating. */
export const quotes: readonly Quote[] = [
  {
    text: "If you’re afraid to fail, then you’re probably going to fail.",
    attribution: "Kobe Bryant",
    source:
      "GQ, “Kobe Bryant Is In It to Win It,” J.R. Moehringer, March 1, 2010 — https://www.gq.com/story/kobe-bryant-gq-in-it-to-win-it-2010",
  },
  {
    text: "The most important thing is to try and inspire people so that they can be great in whatever they want to do.",
    attribution: "Kobe Bryant",
    source:
      "Gulf News interview, 2013 — https://gulfnews.com/sport/kobe-bryant-in-dubai-title-number-six-will-be-good-1.1232923",
  },
  {
    text: "Rest at the end, not in the middle.",
    attribution:
      "Kobe Bryant, sharing a saying from his high-school English teacher",
    source:
      "School of Greatness interview, 2018 (via CNBC) — https://www.cnbc.com/make-it/2018/09/21/kobe-bryant-lives-by-this-mantra-from-his-high-school-english-teacher.html",
  },
];
const ROTATION_OFFSET = 0;
function dayNumber(date: Date): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
}
/** The quote for a local calendar day; it changes at local midnight. */
export function quoteForDay(date: Date = new Date()): Quote {
  const n = quotes.length;
  const i = (((dayNumber(date) + ROTATION_OFFSET) % n) + n) % n;
  return quotes[i];
}

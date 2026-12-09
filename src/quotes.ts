/* Only quotes whose exact wording was checked against a primary or reputable source. */
export type Quote = {
  text: string;
  attribution: string;
  source: string;
};
export const quotes: readonly Quote[] = [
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
/** Whole days since 1970 in local time, so the quote changes at local midnight. */
export function quoteForDay(date: Date = new Date()): Quote {
  const day = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
  return quotes[day % quotes.length];
}

/* Exact wording checked against the GQ interview below. */
export type Quote = {
  text: string;
  attribution: string;
  source: string;
};
/** The one quote shown on the opening page, every day. */
export const openingQuote: Quote = {
  text: "If you’re afraid to fail, then you’re probably going to fail.",
  attribution: "Kobe Bryant",
  source:
    "GQ, “Kobe Bryant Is In It to Win It,” J.R. Moehringer, March 1, 2010 — https://www.gq.com/story/kobe-bryant-gq-in-it-to-win-it-2010",
};

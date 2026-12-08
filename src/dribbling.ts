export const DRIBBLING_VIDEO_ID = "AuJ3nSp_s80";
export const DRIBBLING_VIDEO_URL = `https://www.youtube.com/watch?v=${DRIBBLING_VIDEO_ID}`;
export const DRIBBLING_VIDEO_TITLE =
  "The Ultimate 5-10 Minute Ball Handling Workout For BEGINNERS";
export const DRIBBLING_VIDEO_CHANNEL = "Ryan Jones";
export function videoLink(seconds: number): string {
  return `${DRIBBLING_VIDEO_URL}&t=${seconds}s`;
}
export type DribblingTask = { id: string; title: string; hint?: string };
export type DribblingDrill = {
  step: number;
  title: string;
  /** Chapter start in the video, in seconds. */
  start: number;
  /** Only what the video states (reps, or "bonus"). */
  tag?: string;
  intro: string;
  tasks: DribblingTask[];
  bonus?: boolean;
};
export const dribblingKeys = {
  start: 31,
  text: "Stay wide, butt down, chest up. Work your weak hand twice, even three times, as much as your strong hand. Be consistent, and once a drill feels easy, go faster and harder until you lose the ball.",
};
export const dribblingDrills: DribblingDrill[] = [
  {
    step: 1,
    title: "V dribble",
    start: 99,
    tag: "50 each hand",
    intro:
      "A great test of your weak hand. Wide base, one hand at a time: V across to the other knee and back, knee to knee. Rock your body with the ball.",
    tasks: [
      {
        id: "drib2-v-left",
        title: "V dribble · left hand · 50",
        hint: "Get at least over to the other knee, then come back with one hand.",
      },
      {
        id: "drib2-v-right",
        title: "V dribble · right hand · 50",
        hint: "Once you're comfortable, go faster until you lose the ball.",
      },
    ],
  },
  {
    step: 2,
    title: "Pound series",
    start: 153,
    intro:
      "Wide base, butt down, chest up. Use your fingertips and finger pads. Do all four heights on each side.",
    tasks: [
      {
        id: "drib2-pound-1",
        title: "1 · Ankle-height pounds",
        hint: "Low and loud, with fingertips.",
      },
      {
        id: "drib2-pound-2",
        title: "2 · Waist-height pounds",
        hint: "Don't go straight over the top like a robot. Make a slight circle at the top.",
      },
      {
        id: "drib2-pound-3",
        title: "3 · Shoulder (or at least chest) height pounds",
        hint: "The slight circle lets you manipulate the ball and react to a defender.",
      },
      {
        id: "drib2-pound-4",
        title: "4 · Low taps",
        hint: "Keep the ball going as low as you can without letting it run out.",
      },
      {
        id: "drib2-pound-other-side",
        title: "Do all four on the other side",
        hint: "Low taps, ankle, waist, shoulder. Same on both hands.",
      },
    ],
  },
  {
    step: 3,
    title: "Figure 8",
    start: 213,
    intro:
      "A beginner drill that's a little more advanced. Take the low taps and weave the ball in a figure-eight around your leg.",
    tasks: [
      {
        id: "drib2-figure-8",
        title: "Figure 8 around the leg",
        hint: "The last dribble needs to be a little harder to get it through. Let your body go where the ball goes.",
      },
      {
        id: "drib2-figure-8-reverse",
        title: "Figure 8 reversed",
        hint: "Go the other way around and keep the pattern going.",
      },
    ],
  },
  {
    step: 4,
    title: "In-and-out",
    start: 243,
    intro:
      "Wide base. Take a couple of pound dribbles, push the ball with your hand on top over to the middle of your frame, then bring it back and reset with a couple of dribbles.",
    tasks: [
      {
        id: "drib2-in-out-first",
        title: "In-and-out · first hand",
        hint: "Sell the fake crossover to the middle, then come back.",
      },
      {
        id: "drib2-in-out-other",
        title: "In-and-out · other hand",
        hint: "Let your shoulders go with the ball to sell it.",
      },
    ],
  },
  {
    step: 5,
    title: "Between the legs progression",
    start: 277,
    intro:
      "One leg forward: if the ball goes from right hand to left, the left foot is forward. Build it up, then try scissors.",
    tasks: [
      {
        id: "drib2-between-1",
        title:
          "Step 1 · a couple of pound dribbles, through, a couple to reset, back through",
        hint: "Rep it out until it feels comfortable.",
      },
      {
        id: "drib2-between-2",
        title: "Step 2 · one dribble through, one through, then continuous",
        hint: "Do the same on the other side. Rock your body with the ball.",
      },
      {
        id: "drib2-scissors",
        title: "Step 3 · scissors (harder)",
        hint: "Pound, split your feet and go through: pop, pop, through. Then go continuous, switching your feet.",
      },
    ],
  },
  {
    step: 6,
    title: "Bonus: walking between the legs",
    start: 346,
    tag: "bonus · advanced",
    intro:
      "A little more advanced, to build toward. Instead of a wide base, walk forward with the ball going between the legs every dribble.",
    bonus: true,
    tasks: [
      {
        id: "drib2-walk-between-forward",
        title: "Walk forward · between the legs every dribble",
        hint: "Tween, tween, tween, just walking down.",
      },
      {
        id: "drib2-walk-between-backward",
        title: "Walk backward · between the legs every dribble",
        hint: "At the end, back it up. Once you get the hang of it, try little skip-hops.",
      },
    ],
  },
  {
    step: 7,
    title: "Bonus: walking behind the back",
    start: 384,
    tag: "bonus · advanced",
    intro:
      "Wide base. Go behind the back and take a small step with every dribble, on the side the ball comes out.",
    bonus: true,
    tasks: [
      {
        id: "drib2-walk-behind-forward",
        title: "Walk up the court · behind the back with a step each dribble",
        hint: "Left foot step and left-hand grab, right foot step and right-hand grab.",
      },
      {
        id: "drib2-walk-behind-backward",
        title: "Go backward · behind the back",
        hint: "Same step with each dribble, going backward.",
      },
    ],
  },
];
export const dribblingTaskIds = dribblingDrills.flatMap((d) =>
  d.tasks.map((t) => t.id),
);
export function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

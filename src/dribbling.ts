export const DRIBBLING_VIDEO_ID = "CLoWxOvlHkk";
export const DRIBBLING_VIDEO_URL = `https://www.youtube.com/watch?v=${DRIBBLING_VIDEO_ID}`;
export const DRIBBLING_VIDEO_TITLE =
  "The Ultimate 5 Minute Ball Handling Workout for BEGINNERS";
export const DRIBBLING_VIDEO_CHANNEL = "ILoveBasketballTV";
export const DRIBBLING_COACH = "Coach Ryan Jones";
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
export const dribblingDrills: DribblingDrill[] = [
  {
    step: 1,
    title: "Pound dribble",
    start: 51,
    tag: "20 · 20 · 20",
    intro:
      "Wide feet, low base, butt down and chest up. Pound the ball: 20 at ankle height, 20 at hip height, then 20 at shoulder height. Then switch hands.",
    tasks: [
      {
        id: "dribbling-pound-right",
        title: "Right hand · 20 ankle, 20 hip, 20 shoulder",
        hint: "Use your fingertips, push through the elbow and flick the wrist. Loud, hard dribbles.",
      },
      {
        id: "dribbling-pound-left",
        title: "Left hand · 20 ankle, 20 hip, 20 shoulder",
        hint: "Spend extra time on your weak hand. Don't slap the ball or dribble soft.",
      },
    ],
  },
  {
    step: 2,
    title: "Figure eight",
    start: 123,
    intro:
      "Stay low with your fingertips and weave the ball around your legs, switching hands each time.",
    tasks: [
      {
        id: "dribbling-figure-eight-behind",
        title: "Figure eight · behind the leg first",
        hint: "Keep it low. Make the last dribble a harder one to get it through.",
      },
      {
        id: "dribbling-figure-eight-front",
        title: "Figure eight · in front of the leg first",
        hint: "Go both directions: behind the leg, then in front.",
      },
    ],
  },
  {
    step: 3,
    title: "V dribble",
    start: 159,
    intro:
      "One hand at a time from a low, wide base. Dribble in a V from side to side, out toward the other knee and back.",
    tasks: [
      {
        id: "dribbling-v-right",
        title: "V dribble · right hand",
        hint: "Get the ball to the other knee, then V back. Find your rhythm.",
      },
      {
        id: "dribbling-v-left",
        title: "V dribble · left hand",
        hint: "Get equal with both hands. Once it's smooth, try going a little faster.",
      },
    ],
  },
  {
    step: 4,
    title: "In-and-out dribble",
    start: 193,
    intro:
      "Keep your hand on top or on the side. Push the ball over the top toward the middle of your body, then back out, all in one dribble.",
    tasks: [
      {
        id: "dribbling-in-out-left",
        title: "In-and-out · left hand",
        hint: "A couple of pound dribbles, then in and out. Sell the fake crossover.",
      },
      {
        id: "dribbling-in-out-right",
        title: "In-and-out · right hand",
        hint: "Great for ball control: it helps you change direction and speed.",
      },
    ],
  },
  {
    step: 5,
    title: "Between the legs",
    start: 231,
    intro:
      "Build it in three steps from a low, wide base. Start with the left foot forward, ball in the right hand.",
    tasks: [
      {
        id: "dribbling-between-1",
        title:
          "Step 1 · a few pound dribbles, go between, a few more, come back",
        hint: "Take a couple of pound dribbles on each side of the leg.",
      },
      {
        id: "dribbling-between-2",
        title: "Step 2 · continuous back and forth through the left leg",
        hint: "Do step 1 until you get the hang of it first.",
      },
      {
        id: "dribbling-between-3",
        title: "Step 3 · between the legs every dribble, alternating legs",
        hint: "Shift your body weight with each dribble. Start with a few dribbles at first, then go continuous.",
      },
    ],
  },
  {
    step: 6,
    title: "Behind the back",
    start: 292,
    intro:
      "Same plan as between the legs: build it up. Start with the ball in the right hand.",
    tasks: [
      {
        id: "dribbling-behind-1",
        title:
          "Step 1 · pound dribbles, behind the back, regain it, pound dribbles, other side",
        hint: "Don't be frustrated if you struggle. Everyone starts somewhere.",
      },
      {
        id: "dribbling-behind-2",
        title: "Step 2 · continuous behind the back every dribble",
        hint: "Shift your weight, stay low and wide, and pick up speed when you're ready.",
      },
    ],
  },
  {
    step: 7,
    title: "Bonus: walking between the legs",
    start: 334,
    tag: "bonus · harder",
    intro:
      "Stay upright and walk up and down the court with a between-the-legs dribble on every step. These are harder, so work toward them.",
    bonus: true,
    tasks: [
      {
        id: "dribbling-walk-forward",
        title: "Walk forward · between the legs each step",
        hint: "Left foot forward, right hand goes between. Keep the same rhythm, head up.",
      },
      {
        id: "dribbling-walk-backward",
        title: "Walk backward · between the legs each step",
        hint: "At the other end, reverse it and go backward. Step with the left as the ball goes left, right as it goes right.",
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

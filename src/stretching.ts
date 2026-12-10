export const STRETCHING_CHECKLIST_KEY = "mamba-stretching-checklist-v1";
export function demoUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}
export type StretchMove = {
  id: string;
  name: string;
  /** Reps or time, as given in the routine. */
  amount: string;
  tip: string;
  videoId: string;
  /** Shown on the demo link when the video is not the exact setup. */
  demoNote?: string;
};
export type StretchGroup = {
  step: number;
  title: string;
  time: string;
  intro: string;
  moves: StretchMove[];
};
export const stretchingGroups: StretchGroup[] = [
  {
    step: 1,
    title: "Before play, without the band",
    time: "about 5 min",
    intro: "Move every joint and wake up your body before you touch the ball.",
    moves: [
      {
        id: "stretch-ankle-rocks",
        name: "Knee-to-wall ankle rocks",
        amount: "10 per side",
        tip: "Keep your heel flat on the floor and push your knee forward over your toes.",
        videoId: "ElrpduJn92Y",
      },
      {
        id: "stretch-leg-swings",
        name: "Leg swings",
        amount: "10 front to back + 10 side to side per leg",
        tip: "Hold the wall or a hoop for balance and swing loose, never kicking hard.",
        videoId: "korxBhGzzJE",
      },
      {
        id: "stretch-lunge-twist",
        name: "Walking lunge with a twist",
        amount: "Length of the court",
        tip: "Step long, drop your back knee, then turn your chest toward the front knee.",
        videoId: "1Y2o9Tw0uDg",
      },
      {
        id: "stretch-high-knees",
        name: "High knees, butt kicks & side shuffles",
        amount: "Down and back",
        tip: "Go light on your feet and speed up a little on each pass.",
        videoId: "2AvGxThvq_8",
      },
      {
        id: "stretch-jumps-landings",
        name: "Jumps and landings",
        amount: "5 two-foot jumps + 3 single-leg hops per leg",
        tip: "Land softly with bent knees. Stick each landing and hold it still for a second.",
        videoId: "UM8rfKNB0iA",
      },
    ],
  },
  {
    step: 2,
    title: "Before play, with the band",
    time: "about 7 min",
    intro:
      "Strength for your hips, glutes, ankles and shoulders, all with one resistance band.",
    moves: [
      {
        id: "stretch-band-walks",
        name: "Band walks",
        amount: "10 steps sideways each way",
        tip: "Band above the knees or at the ankles. Sit low and keep your knees pushed out.",
        videoId: "mKCe63bpPxA",
      },
      {
        id: "stretch-monster-walks",
        name: "Monster walks",
        amount: "10 steps forward and diagonally each way",
        tip: "Stay low, toes forward, and take big controlled steps without letting the band slack.",
        videoId: "RZ5gkPO2oyw",
      },
      {
        id: "stretch-glute-bridge",
        name: "Banded glute bridge",
        amount: "2 sets of 10",
        tip: "Band just above the knees. Ribs down, and squeeze your glutes at the top.",
        videoId: "Zr2RLjIjCN0",
      },
      {
        id: "stretch-single-leg-balance",
        name: "Single-leg balance with a partner’s gentle pushes",
        amount: "20 seconds per leg",
        tip: "Stand on one leg with a soft knee while a partner gives light pushes. Don’t let your knee cave in.",
        videoId: "qbIVRU85R00",
        demoNote: "Partner-push demo",
      },
      {
        id: "stretch-pull-aparts",
        name: "Band pull-aparts",
        amount: "2 sets of 12",
        tip: "Arms straight at shoulder height. Pull the band apart by squeezing your shoulder blades.",
        videoId: "eZwnwWMkEL4",
      },
      {
        id: "stretch-ankle-eversion",
        name: "Ankle band eversion & inversion",
        amount: "12 each way per foot",
        tip: "Sit with your leg straight. Turn your foot out (eversion), then in (inversion), slowly.",
        videoId: "Lit0LYr7RLY",
      },
    ],
  },
  {
    step: 3,
    title: "After practice",
    time: "about 3 min · 20–30 seconds per side",
    intro: "Slow, relaxed stretches. Breathe and never bounce.",
    moves: [
      {
        id: "stretch-seated-hamstring",
        name: "Seated hamstring stretch",
        amount: "20–30 seconds per side",
        tip: "Sit tall with one leg straight and reach toward your toes from your hips.",
        videoId: "HFPbNaMzW3M",
      },
      {
        id: "stretch-hip-flexor",
        name: "Half-kneeling hip flexor stretch",
        amount: "20–30 seconds per side",
        tip: "Squeeze the glute of the back leg and slide your hips forward a little.",
        videoId: "mzPvzMivukw",
      },
      {
        id: "stretch-quad",
        name: "Standing quad stretch",
        amount: "20–30 seconds per side",
        tip: "Hold a wall for balance, knees together, and stand tall.",
        videoId: "j-KreYRNOCc",
      },
      {
        id: "stretch-calf",
        name: "Calf stretch against the wall",
        amount: "20–30 seconds per side",
        tip: "Back leg straight, heel down, toes pointing forward. Lean toward the wall.",
        videoId: "2_2GMXTc1BE",
      },
      {
        id: "stretch-butterfly",
        name: "Butterfly adductor stretch",
        amount: "20–30 seconds per side",
        tip: "Sit tall, soles of your feet together, and let your knees relax toward the floor.",
        videoId: "4J7kbCmPScQ",
      },
    ],
  },
];
export const stretchingTaskIds = stretchingGroups.flatMap((g) =>
  g.moves.map((m) => m.id),
);

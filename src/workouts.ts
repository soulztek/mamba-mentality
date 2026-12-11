export const workoutIds = [
  "fundamentals",
  "scorer",
  "dribbling",
  "stretching",
  "tracker",
  "log",
] as const;
export type WorkoutId = (typeof workoutIds)[number];
export const workoutMeta: Record<
  WorkoutId,
  { label: string; subtitle: string }
> = {
  fundamentals: {
    label: "Fundamentals",
    subtitle: "Workout 1: Fundamentals",
  },
  scorer: {
    label: "45-Min Scorer",
    subtitle: "Workout 2: 45-Min Scorer",
  },
  dribbling: {
    label: "Dribbling",
    subtitle: "Workout 3: Dribbling",
  },
  stretching: {
    label: "Stretching",
    subtitle: "Stretching: Injury Prevention",
  },
  tracker: {
    label: "Assessments",
    subtitle: "Assessments: Shots & Speed",
  },
  log: {
    label: "Log",
    subtitle: "Log: Calendar & Weekly Goal",
  },
};
export type ScorerTask = {
  id: string;
  title: string;
  hint: string;
};
export type ScorerMove = {
  name: string;
  tasks: [ScorerTask, ScorerTask];
  demoIds?: [string, string];
};
export type ScorerSection = {
  step: number;
  title: string;
  minutes: number;
  tag?: string;
  intro: string;
  tasks?: ScorerTask[];
  moves?: ScorerMove[];
  demoIds?: string[];
  demoSummary?: string;
};
export const scorerSections: ScorerSection[] = [
  {
    step: 1,
    title: "Warm up",
    minutes: 5,
    tag: "5 min · easy",
    intro:
      "Form shooting close to the rim, then stationary ball handling. Comfortable movement only.",
    tasks: [
      {
        id: "scorer-warmup-form",
        title: "Close form shots · Make 5",
        hint: "Stay close. Feet set, elbow in, follow through.",
      },
      {
        id: "scorer-warmup-handles",
        title: "Stationary handles done",
        hint: "Pound dribbles and simple crossovers in place. Eyes up.",
      },
    ],
    demoIds: ["form-shot", "warmup-dribble"],
    demoSummary: "Show warm-up demos & tips",
  },
  {
    step: 2,
    title: "Catch & shoot",
    minutes: 10,
    intro:
      "Spot up at five places. Hands ready before the catch. Use a 1-2 step or a hop into your shot.",
    tasks: [
      {
        id: "scorer-spot-left-corner",
        title: "Left corner · Make 5",
        hint: "Shot-ready hands. Catch, set your feet, shoot.",
      },
      {
        id: "scorer-spot-left-wing",
        title: "Left wing · Make 5",
        hint: "Shot-ready hands. Catch, set your feet, shoot.",
      },
      {
        id: "scorer-spot-top",
        title: "Top · Make 5",
        hint: "Shot-ready hands. Catch, set your feet, shoot.",
      },
      {
        id: "scorer-spot-right-wing",
        title: "Right wing · Make 5",
        hint: "Shot-ready hands. Catch, set your feet, shoot.",
      },
      {
        id: "scorer-spot-right-corner",
        title: "Right corner · Make 5",
        hint: "Shot-ready hands. Catch, set your feet, shoot.",
      },
    ],
  },
  {
    step: 3,
    title: "Catch & drive",
    minutes: 8,
    intro: "Catch, then attack the rim with one hard dribble. Work both sides.",
    tasks: [
      {
        id: "scorer-drive-rip-right",
        title: "Rip-through drive, right · Make 5",
        hint: "Rip the ball low across your body, one dribble, finish right hand.",
      },
      {
        id: "scorer-drive-rip-left",
        title: "Rip-through drive, left · Make 5",
        hint: "Rip the ball low across your body, one dribble, finish left hand.",
      },
      {
        id: "scorer-drive-fake-right",
        title: "Shot fake and drive, right · Make 5",
        hint: "Show the ball like a shot, then go. One dribble to the rim.",
      },
      {
        id: "scorer-drive-fake-left",
        title: "Shot fake and drive, left · Make 5",
        hint: "Show the ball like a shot, then go. One dribble to the rim.",
      },
    ],
  },
  {
    step: 4,
    title: "3 attacking handles",
    minutes: 8,
    intro: "Three attack dribbles. Finish at the rim, both hands.",
    moves: [
      {
        name: "Crossover attack",
        tasks: [
          {
            id: "scorer-attack-crossover-right",
            title: "Right side · Make 5",
            hint: "Hard crossover, then explode. Finish right hand.",
          },
          {
            id: "scorer-attack-crossover-left",
            title: "Left side · Make 5",
            hint: "Hard crossover, then explode. Finish left hand.",
          },
        ],
        demoIds: ["crossover-layup-right", "crossover-layup-left"],
      },
      {
        name: "Between the legs",
        tasks: [
          {
            id: "scorer-attack-between-right",
            title: "Right side · Make 5",
            hint: "Bounce the ball through your legs, then go. Finish right hand.",
          },
          {
            id: "scorer-attack-between-left",
            title: "Left side · Make 5",
            hint: "Bounce the ball through your legs, then go. Finish left hand.",
          },
        ],
      },
      {
        name: "In-and-out attack",
        tasks: [
          {
            id: "scorer-attack-inout-right",
            title: "Right side · Make 5",
            hint: "Fake inward, keep it in the same hand, then go. Finish right hand.",
          },
          {
            id: "scorer-attack-inout-left",
            title: "Left side · Make 5",
            hint: "Fake inward, keep it in the same hand, then go. Finish left hand.",
          },
        ],
        demoIds: ["in-and-out-layup-right", "in-and-out-layup-left"],
      },
    ],
  },
  {
    step: 5,
    title: "3 pull-up jumpers",
    minutes: 10,
    intro:
      "Three pull-up moves. Stop balanced and use your normal shot. Work both directions.",
    moves: [
      {
        name: "One-dribble pull-up",
        tasks: [
          {
            id: "scorer-pullup-onedribble-right",
            title: "Right side · Make 5",
            hint: "One hard dribble, gather with both hands, shoot on balance.",
          },
          {
            id: "scorer-pullup-onedribble-left",
            title: "Left side · Make 5",
            hint: "One hard dribble, gather with both hands, shoot on balance.",
          },
        ],
      },
      {
        name: "Crossover pull-up",
        tasks: [
          {
            id: "scorer-pullup-crossover-right",
            title: "Right side · Make 5",
            hint: "Cross, then rise into your shot. Stay balanced. No fade needed.",
          },
          {
            id: "scorer-pullup-crossover-left",
            title: "Left side · Make 5",
            hint: "Cross, then rise into your shot. Stay balanced. No fade needed.",
          },
        ],
        demoIds: ["crossover-pullup-right", "crossover-pullup-left"],
      },
      {
        name: "Hesitation pull-up",
        tasks: [
          {
            id: "scorer-pullup-hesitation-right",
            title: "Right side · Make 5",
            hint: "Sell a brief pause, then rise and shoot. No step-back needed.",
          },
          {
            id: "scorer-pullup-hesitation-left",
            title: "Left side · Make 5",
            hint: "Sell a brief pause, then rise and shoot. No step-back needed.",
          },
        ],
      },
    ],
  },
  {
    step: 6,
    title: "Free throws",
    minutes: 4,
    intro: "Cool down with free throws. Same form every shot.",
    tasks: [
      {
        id: "scorer-ft",
        title: "Free throws · Make 5",
        hint: "Use the marked line. Breathe. Hold your follow-through.",
      },
    ],
  },
];
export const scorerTaskIds = scorerSections.flatMap((section) => [
  ...(section.tasks ?? []).map((task) => task.id),
  ...(section.moves ?? []).flatMap((move) => move.tasks.map((task) => task.id)),
]);
export const scorerMinutes = scorerSections.reduce(
  (sum, section) => sum + section.minutes,
  0,
);
export function isWorkoutId(value: unknown): value is WorkoutId {
  return (workoutIds as readonly unknown[]).includes(value);
}

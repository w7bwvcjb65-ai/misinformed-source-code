export type AnswerOption = { label: string; points?: number };

export type Question = {
  id: number;
  prompt: string;
  answers: AnswerOption[];
};

export const questions: Question[] = [
  {
    id: 1,
    prompt: "How often do you get news from social media?",
    answers: [
      { label: "Every day" },
      { label: "Sometimes" },
      { label: "Rarely" },
      { label: "Never" },
    ],
  },
  {
    id: 2,
    prompt: "When you see amazing news online, what do you usually do first?",
    answers: [
      { label: "Share it with others", points: 0 },
      { label: "Read the whole post", points: 70 },
      { label: "Check where it comes from", points: 100 },
      { label: "Keep scrolling", points: 30 },
    ],
  },
  {
    id: 3,
    prompt: "How often do you check the source before sharing information?",
    answers: [
      { label: "Always", points: 100 },
      { label: "Most of the time", points: 75 },
      { label: "Sometimes", points: 40 },
      { label: "Never", points: 0 },
    ],
  },
  {
    id: 4,
    prompt: "What would make you more likely to believe a news story?",
    answers: [
      { label: "A lot of people sharing it", points: 0 },
      { label: "A convincing image or video", points: 40 },
      { label: "A reliable source", points: 100 },
      { label: "An emotional headline", points: 20 },
    ],
  },
  {
    id: 5,
    prompt: "How confident are you at recognising fake news?",
    answers: [
      { label: "Very confident" },
      { label: "Quite confident" },
      { label: "Not very confident" },
      { label: "Not confident at all" },
    ],
  },
];

export const metroImage = "https://images.pexels.com/photos/39218681/pexels-photo-39218681.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";

export const scenarios = {
  false: {
    account: "Northbridge Daily Updates",
    accountInitials: "ND",
    headline: "Northbridge Metro announces free travel for the entire month of December.",
    description: "According to a recent announcement, all passengers will be able to use the city's public transport network without paying for tickets from Monday. The measure is reportedly part of a new campaign to encourage sustainable travel.",
    engagement: "12.4K likes · 3.8K shares",
    callToAction: "Share this with your friends!",
    source: "",
  },
  verified: {
    account: "Digital Safety Guide",
    accountInitials: "DS",
    headline: "Two-step verification adds an extra layer of security to your online accounts.",
    description: "Even if someone discovers your password, two-step verification can help prevent them from accessing your account without the additional verification step.",
    engagement: "8.2K likes · 2.1K shares",
    callToAction: "Share this security tip with your friends!",
    source: "WhatsApp Help Center — Two-step verification",
  },
} as const;

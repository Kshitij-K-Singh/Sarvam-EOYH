import type { Kind } from "./types";
export type Scenario = {
  kind: Kind;
  title: string;
  language: string;
  question: string;
  choices: string[];
  answer: number;
  script: string;
  alternative: string;
  speaker: string;
  code?: string;
  localQuestion?: string;
};
const payment = {
  kind: "payment",
  title: "Payment reminder",
  language: "Hindi",
  question: "How much did you hear?",
} as const;
const train = {
  kind: "rail",
  title: "Train booking",
  language: "Hindi",
  question: "Which seat did you hear?",
  choices: ["Seat 17", "Seat 27", "Seat 37", "Seat 72"],
  answer: 1,
} as const;
export const sample: Scenario[] = [
  {
    ...payment,
    choices: ["₹12,150", "₹12,400", "₹12,450", "₹12,540"],
    answer: 2,
    speaker: "Aparna",
    script:
      "आपके personal loan की इस महीने की EMI, 12,450 रुपये, 5 October को due थी।",
    alternative: "",
  },
  {
    ...train,
    choices: [...train.choices],
    speaker: "Sanchita",
    script: "Coach B4, seat 27 lower berth.",
    alternative: "",
  },
  {
    kind: "city",
    title: "Bengaluru call",
    language: "English",
    question: "How long ago did she say it?",
    choices: ["45 min", "15 min", "10 min", "35 min"],
    answer: 0,
    speaker: "Bengaluru demo",
    script:
      "So… Tamizhselvi said she’ll reach in ten minutes. That was, like, forty-five minutes ago, machaa.",
    alternative: "",
  },
];
export const live: Scenario[] = [
  {
    ...payment,
    title: "Payment alert",
    choices: ["₹1,011", "₹1,101", "₹1,111", "₹11,111"],
    answer: 2,
    speaker: "",
    script: "आपको ₹1,111 प्राप्त हुए हैं।",
    alternative: "आपको एक हज़ार एक सौ ग्यारह रुपये प्राप्त हुए हैं।",
  },
  {
    ...train,
    choices: [...train.choices],
    speaker: "",
    script: "आपकी सीट संख्या 27 है।",
    alternative: "आपकी सीट संख्या सत्ताईस है।",
  },
  {
    kind: "city",
    title: "Chai order",
    language: "Hindi",
    question: "How many cups of chai?",
    choices: ["6 cups", "16 cups", "60 cups", "10 cups"],
    answer: 1,
    speaker: "",
    script: "भैया, 16 कप चाय बना देना।",
    alternative: "भैया, सोलह कप चाय बना देना।",
  },
];

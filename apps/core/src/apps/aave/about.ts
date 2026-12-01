import type { AppAbout } from "@auni/shared";

export default {
  id: "aave",
  name: "Aave",
  does: "Earn on idle cash",
  starts: [
    {
      title: "Put my idle cash to work",
      prompt: "Put my idle cash into Aave so it earns.",
      moves: true,
    },
    {
      title: "What does it pay now?",
      prompt: "What does Aave pay on cash right now, on each chain I could use?",
    },
    {
      title: "Bring it all back",
      prompt: "Bring everything I have in Aave back to cash.",
      moves: true,
    },
  ],
  // A tile of its own lavender: a white one vanished on a white sheet.
  mark: {
    background: "#efeffe",
    ring: "rgb(147 145 247 / 0.15)",
    fit: "contain",
    size: 0.76,
  },
  tools: {
    aave_supply: {
      kind: "money",
      copy: [
        "Preparing your savings deposit",
        "Prepared your savings deposit",
        "Couldn’t prepare that deposit",
      ],
      sends: true,
    },
    aave_withdraw: {
      kind: "money",
      copy: [
        "Preparing to bring your cash back",
        "Prepared to bring your cash back",
        "Couldn’t prepare that",
      ],
      sends: true,
    },
  },
} satisfies AppAbout;

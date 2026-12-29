type Counts = Record<string, number>;
export type Score = {
  Total: number;
  Grade: string;
  Best: string;
  Worst: string;
  Feedback: string;
  Savings: number;
  Open: number;
  Evidence: number;
  Metrics: {
    Name: string;
    Explanation: string;
    Score: number;
    Raw: number;
    Weight: number;
    Contribution: number;
    Samples: number;
    Target: number;
    Sources: string[] | null;
  }[];
};
export type Item = {
  ID: string;
  Category: string;
  Name: string;
  Rarity: string;
  Color: string;
  Price: number;
};
type Check = { Label: string; Value: number; Target: number };
export type Career = {
  badgeXP: number;
  expenses: number;
  final: { score: Score }[];
  profile: {
    Day: number;
    Mode: string;
    XP: number;
    Level: number;
    Tier: number;
    Points: number;
    Since: number;
    Wallet: number;
    Closed: number;
    SalaryTotal: number;
    BonusTotal: number;
    Spent: number;
    Accrued: number;
    Path: string;
    Warning: string;
    WarningDay: number;
    Decision: string;
    Rest: boolean;
    Expenses: boolean;
    Refreshed: number;
    Changed: number;
    Counts: Counts;
    Skills: Counts;
    Owned: Counts;
    Badges: Counts;
    Equipped: Record<string, string>;
    Past: string[];
    Discoveries: string[];
    Endings: string[];
    Project: string;
    Tasks: {
      ID: string;
      Member: string;
      Request: string;
      Status: string;
      Due: number;
    }[];
  };
  title: string;
  limit: number;
  floor: number;
  next: number;
  score: Score;
  checks: Check[] | null;
  jobs: {
    Title: string;
    Expert: string;
    Work: string;
    Level: number;
    Salary: number;
  }[];
  skills: {
    ID: string;
    Name: string;
    Effect: string;
    Level: number;
    Branch: string;
    Requires: string;
    Cost: number;
  }[];
  items: Item[];
  badges: {
    Name: string;
    Goal: string;
    Key: string;
    Category: string;
    Target: number;
  }[];
  missions: {
    ID: string;
    Name: string;
    Count: number;
    Target: number;
    XP: number;
    End: number;
    Done: boolean;
  }[];
  team: {
    id: string;
    name: string;
    skill: number;
    load: number;
    stress: number;
    available: boolean;
    duration: number;
  }[];
  portfolio: {
    company_name: string;
    spend: number;
    orders: number;
    reliability: number;
    quality: number;
  }[];
  projects: string[];
  ledger: {
    id: string;
    day: number;
    reward: string;
    amount: number;
    entity_id: string;
  }[];
  income: {
    id: string;
    day: number;
    kind: string;
    amount: number;
    balance: number;
  }[];
  history: {
    id: string;
    day: number;
    kind: string;
    entity: string;
    detail: {
      body?: string;
      old?: string;
      new?: string;
      next: number;
      salary: number;
      strategy?: string;
      projection?: number;
      Name?: string;
    };
  }[];
  reviews: {
    id: string;
    report: {
      period: string;
      day: number;
      from: number;
      position: string;
      score: Score;
      state: { energy: number; stress: number };
      xp: number;
      level: number;
      previous: { score: number | null }[];
      decision?: string;
      checks?: Check[];
      reviewed?: number;
      quotes?: number;
      resolved?: number;
      activity?: { reward: string; n: number }[];
      pay?: { body: string; net: number; eligible: boolean };
      ranking?: {
        Name: string;
        Score: number;
        Dept: string;
        Integrity: number;
        Load: number;
      }[];
      previousRank: number;
    };
  }[];
};

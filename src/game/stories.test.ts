import { it, expect } from "vitest";
import catalogue from "../../backend/internal/server/choices.json";
import maps from "../world/maps.json";
import { fresh } from "./data";
import { conversation } from "./conversation";
import { personal } from "./personal";
import { advance } from "./clock";
import {
  options,
  respond,
  matchChoice,
  morningMessages,
  message,
} from "./choices";
import { byKey, pendingStory, decisions, invite } from "./stories";
import { referrals, coordination } from "./network";

const game = () =>
  fresh({
    name: "Ayu",
    id: "01",
    difficulty: "Normal",
    energy: 100,
    level: 1,
    integrity: 100,
    reputation: 50,
    xp: 0,
    avatar: 0,
  });
it("keeps reminders and follow-ups on the request that triggered them", () => {
  const g = game(),
    [a, b] = g.requests;
  respond(g, 2, message("promise", a));
  g.day++;
  morningMessages(g);
  const keys = (r: typeof a) => options(g, 2, r).map((o) => o.key);
  expect(keys(a)).toContain("update");
  expect(keys(b)).not.toContain("update");
  g.messages.push(
    {
      contact: 2,
      day: g.day,
      topic: a.id,
      key: "late",
      body: message("late", a),
      mine: true,
      read: true,
      time: "08:01",
    },
    {
      contact: 2,
      body: byKey("late")!.reply,
      mine: false,
      read: false,
      time: "08:02",
    },
  );
  expect(keys(a)).toContain("repair");
  expect(keys(b)).not.toContain("repair");
});
it("does not send a second reminder when opening the same morning twice", () => {
  const g = game(),
    r = g.requests[0];
  respond(g, 2, message("promise", r));
  g.day++;
  morningMessages(g);
  const restored = JSON.parse(JSON.stringify(g));
  morningMessages(restored);
  expect(restored.messages).toEqual(g.messages);
});
it("keeps trust and recent conflict separate, including follow-up options", () => {
  const g = game();
  g.dialogue = { 5: { trust: 80, gain: 0, promises: {} } };
  const say = (key: string) => {
    const body = message(key);
    g.messages.push({
      contact: 5,
      body,
      key,
      mine: true,
      day: g.day,
      time: "10:00",
      read: true,
    });
    const reply = respond(g, 5, body)!;
    g.messages.push({
      contact: 5,
      body: reply,
      mine: false,
      day: g.day,
      time: "10:00",
      read: false,
    });
    return reply;
  };
  expect(say("5")).toBe(byKey("5")?.warm);
  expect(options(g, 5)[0].key).toBe("priority");
  say("late");
  expect(say("lunch")).toBe(byKey("lunch")?.guarded);
  expect(options(g, 5).some((c) => c.key === "join")).toBe(false);
  say("repair");
  expect(say("social")).toBe(byKey("social")?.warm);
  expect(options(g, 5)[0].key).toBe("same");
});
it("reviews a completed workweek once per contact, caps the change and preserves it on reload", () => {
  const g = game();
  g.teamDecisions = Array.from({ length: 5 }, (_, i) => ({
    contact: 5,
    topic: "PR-1001",
    day: i + 1,
    key: "silent",
    score: -1,
  }));
  g.teamDecisions.push({
    day: 4,
    contact: 2,
    topic: "PR-1002",
    key: "kept",
    score: 1,
  });
  g.day = 5;
  morningMessages(g);
  expect(g.dialogue).toBeUndefined();
  g.day = 6;
  morningMessages(g);
  expect(g.dialogue?.[5].trust).toBe(47);
  expect(g.dialogue?.[2].trust).toBe(51);
  const restored = JSON.parse(JSON.stringify(g));
  morningMessages(restored);
  expect(restored).toEqual(g);
  restored.day = 11;
  morningMessages(restored);
  expect(restored.messages).toEqual(g.messages);
  expect(restored.dialogue).toEqual(g.dialogue);
});
it("moves past answered revisions without suppressing a new stage of the same PR", () => {
  const g = game(),
    [r, other] = g.requests;
  g.requests = [r, other];
  r.status = "Rejected";
  r.deadline = 1;
  other.status = "Submitted";
  other.deadline = 2;
  g.messages.push({
    day: 3,
    topic: r.id,
    key: "reason",
    body: message("reason", r),
    mine: true,
    read: true,
    time: "09:16",
    contact: 0,
  });
  g.day = 8;
  g.minute = 554;
  advance(g, 2);
  expect(g.messages.at(-1)?.topic).toBe(other.id);
  r.status = "Pending Approval";
  g.day = 9;
  g.minute = 554;
  advance(g, 2);
  expect(pendingStory(g, 0, r.id)?.key).toBe("managerCheck");
});
it("resolves every dialogue key, branch, actor and unique player line", () => {
  expect(new Set(catalogue.map((c) => c.key)).size).toBe(catalogue.length);
  for (const c of catalogue) {
    expect(matchChoice(c.line)?.key, c.line).toBe(c.key);
    if (c.next) expect(byKey(c.next)?.picks?.length, c.key).toBeGreaterThan(1);
    if (c.scene) expect(byKey(c.scene)?.picks, c.key).toContain(c.key);
    if (c.picks)
      for (const k of c.picks) expect(byKey(k)?.scene, k).toBe(c.key);
    if (c.target !== undefined)
      expect(byKey("answer" + c.target)?.reply, c.key).toBeTruthy();
  }
});
it("gives each map actor two visits and a path to another department", () => {
  const g = game();
  const ids = Object.values(maps).flatMap((f) =>
    f.people
      .split("|")
      .filter(Boolean)
      .map((p) => Number(p.split(" ")[0])),
  );
  expect(ids).toHaveLength(18);
  const greetings = new Set();
  for (const code of ids) {
    greetings.add(conversation(code, g, false).greeting);
    expect(personal(code, 0)?.answer).toBeTruthy();
    expect(personal(code, 1)?.answer).toBeTruthy();
    for (const r of g.requests.filter((r) => r.status !== "Completed"))
      expect(
        referrals(code, r, true).length,
        code + " " + r.id,
      ).toBeGreaterThan(0);
  }
  expect(greetings.size).toBe(ids.length);
  for (let id = 9; id < 24; id++)
    expect(options(g, id)[0].key).toBe("sales" + (id - 9));
});
it("keeps IT, Finance and HR connected across a save and resolves the decision once", () => {
  let g = game();
  g.minute = 554;
  advance(g, 4);
  const send = (id: number, key: string) => {
    const pr = g.requests[0];
    const pending = pendingStory(g, id, pr.id);
    const pick = decisions(pending).find((v) => v.key === key)!;
    expect(pick, key).toBeTruthy();
    g.messages.push({
      contact: id,
      day: g.day,
      topic: pr.id,
      mine: true,
      read: true,
      body: pick.body,
      key,
      time: "09:18",
    });
    expect(respond(g, id, pick.body)).toBeTruthy();
    expect(pendingStory(g, id, pr.id)).toBeUndefined();
  };
  send(2, "split");
  g = JSON.parse(JSON.stringify(g));
  send(1, "single");
  send(3, "rotate");
  expect(g.teamDecisions).toEqual([
    { day: 1, topic: "PR-1001", key: "rotate", score: 1, contact: 3 },
  ]);
  expect(g.player.reputation).toBe(51);
});
it("connects each local contact to all offered recipients and closes the correct PR", () => {
  for (let id = 0; id < 21; id++)
    for (const pick of options(game(), id, game().requests[0], "link")) {
      const g = game(),
        r = g.requests[0];
      respond(g, id, pick.body);
      const row = coordination(g.messages, r)[0];
      const a = options(g, row.contact, r)[0];
      expect(a.key).toBe("answer" + row.contact);
      g.messages.push({
        key: a.key,
        day: 1,
        topic: r.id,
        mine: true,
        contact: row.contact,
        body: a.body,
        time: "08:20",
        read: true,
      });
      expect(coordination(g.messages, r)[0].result).toBeTruthy();
      expect(coordination(g.messages, g.requests[1])).toHaveLength(0);
    }
});
it("suppresses superseded and expired conversations and remembers personal stories", () => {
  const g = game(),
    r = g.requests[0];
  invite(g, "rush", r);
  r.status = "Approved";
  expect(pendingStory(g, 2)).toBeUndefined();
  r.vendor = 1;
  invite(g, "dispatch", r);
  expect(pendingStory(g, 10)?.key).toBe("dispatch");
  g.day = 3;
  expect(pendingStory(g, 10)).toBeUndefined();
  g.messages.push({
    key: "taste",
    mine: true,
    body: "",
    read: true,
    time: "12:00",
    contact: 5,
    day: 1,
  });
  g.day = 4;
  g.minute = 719;
  advance(g, 2);
  expect(pendingStory(g, 5)?.key).toBe("coffeeAgain");
});

import { http } from "../src/api/client";
import { communications } from "../src/api/resources";
import { morningMessages } from "../src/game/choices";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import Chat from "../src/features/Chat";
import Mail from "../src/features/Mail";
import { NpcTalk } from "../src/world/Office";
import { useStore, editGame } from "../src/game/store";
import { useSim } from "../src/api/simulation";
import { contacts, fresh } from "../src/game/data";
import { byKey, invite, pendingStory } from "../src/game/stories";
import { matchChoice, respond } from "../src/game/choices";
import { coordination, referrals, destination } from "../src/game/network";
import { conversation } from "../src/game/conversation";
import { personal } from "../src/game/personal";
import maps from "../src/world/maps.json";
import catalogue from "../backend/internal/server/choices.json";

const officeNames = Object.fromEntries(
  Object.values(maps).flatMap((f) =>
    f.people
      .split("|")
      .filter(Boolean)
      .map((p) => [p.split(" ")[0], p.split(" ").slice(3).join(" ")]),
  ),
);
let officeLinks = 0;
const root = createRoot(document.querySelector("main"));
const game = () => useStore.getState().game;
const seen = new Set();
let typing;
let label = "",
  clicks = 0,
  paths = 0,
  seq = 0;
const check = (ok, why) => {
  if (!ok) throw Error(label + " / " + why);
};
const all = (selector = "button") =>
  Array.from(document.querySelectorAll(selector));
function click(el) {
  check(el && !el.disabled, "missing or disabled button");
  flushSync(() => el.click());
  if (typing) {
    const fn = typing;
    typing = null;
    flushSync(() => fn());
  }
  clicks++;
}
function press(line, selector = "button") {
  const matches = all(selector).filter(
    (b) =>
      b.textContent.trim() === line || b.textContent.startsWith(line + " · "),
  );
  check(
    matches.length === 1,
    line +
      " found " +
      matches.length +
      " in " +
      all(selector)
        .map((b) => b.textContent)
        .join("|")
        .slice(-500),
  );
  click(matches[0]);
}
function fixture(status = "Submitted", vendor = 0, employee = 2) {
  const g = fresh({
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
  g.requests.length = 1;
  Object.assign(g.requests[0], {
    status,
    vendor,
    employee,
    quotes: Object.fromEntries(contacts.slice(9).map((_, i) => [i, 100])),
  });
  g.messages = [];
  g.emails = [{ ...g.emails[0], from: contacts[employee].name }];
  return g;
}
function mount(g, id, mode = "chat", lunch = false, visit) {
  flushSync(() => {
    root.render(null);
  });
  flushSync(() => {
    useStore.setState({
      game: g,
      route: { OfficeChat: { id, request: g.requests[0].id } },
    });
    useSim.setState({
      data:
        mode === "office"
          ? { office: { state: { Personal: { [id]: visit } } }, npcs: [] }
          : undefined,
    });
    root.render(
      mode === "chat" ? (
        <Chat />
      ) : mode === "mail" ? (
        <Mail />
      ) : (
        <NpcTalk
          name={officeNames[id]}
          code={id}
          lunch={lunch}
          disabled={false}
        />
      ),
    );
  });
  if (mode === "mail") {
    click(all(".mailList button")[1]);
    press("Reply");
  }
}
window.officeAction = (path, { Action, Order, Index }, done) => {
  const id = Number(path.split("/")[2]);
  let Last = "";
  const state = useSim.getState().data.office.state;
  const Personal = { ...state.Personal };
  if (Action === "personal")
    Personal[id] = { Stage: Index + 1, Day: game().day };
  const entry = matchChoice(Action);
  if (entry)
    editGame((g) => {
      const body = Action + (Order ? " · " + Order : "");
      if (entry.target !== undefined) {
        const pr = g.requests.find((r) => r.id === Order);
        g.messages.push({
          contact: destination(entry.target, pr),
          day: g.day,
          key: entry.key,
          mine: false,
          topic: Order,
          body:
            Order + " · Info dari " + officeNames[id] + " · " + entry.incoming,
        });
        Last = entry.reply;
        return;
      }
      if (entry.target === undefined)
        g.messages.push({
          contact: id,
          day: g.day,
          key: entry.key,
          mine: true,
          topic: Order,
          body,
        });
      Last = respond(g, id, body);
    });
  useSim.setState({
    data: {
      office: { state: { Last, Personal, Conversations: { [id]: Action } } },
      npcs: [],
    },
  });
  done();
};
function send(key, id, mode = "chat") {
  const c = byKey(key);
  label += " > " + mode + ":" + key;
  const count = game().messages.length;
  const selector =
    mode === "chat"
      ? ".dialogue-options button"
      : mode === "mail"
        ? "dialog button"
        : "button";
  const buttons = all(selector).map((b) => b.textContent);
  check(new Set(buttons).size === buttons.length, "duplicate options");
  press(c.line, selector);
  if (mode === "mail") press("Send", "dialog button");
  const added = game().messages.slice(count);
  const mine = added.filter((m) => m.mine && m.key === key && m.contact === id);
  check(mine.length === 1, "missing/duplicate sent message");
  if (mode !== "office") {
    const replies = added.filter((m) => !m.mine && m.contact === id);
    check(
      replies.length === 1 &&
        replies[0].body &&
        !/belum tersedia|Sudah saya teruskan hari ini/.test(replies[0].body),
      "bad reply " + JSON.stringify(replies),
    );
    if (c.scene) check(replies[0].body === c.reply, "wrong branch");
  } else
    check(document.body.textContent.includes(c.reply), "missing office reply");
  seen.add(key);
}
function walk(g, key, trail, channels) {
  check(!trail.includes(key), "cycle " + key);
  const scene = byKey(key);
  const id = scene.actor < 0 ? 9 + g.requests[0].vendor : scene.actor;
  const prompt = pendingStory(g, id);
  check(prompt?.key === key, "lost prompt " + key);
  seen.add(key);
  for (const pick of scene.picks) {
    const next = byKey(pick).next;
    for (const mode of [
      "chat",
      ...(id < 9 ? ["office"] : []),
      ...(prompt.topic ? ["mail"] : []),
    ]) {
      label = [...trail, key].join("/") + " " + channels + " " + id;
      const copy = structuredClone(g);
      copy.emails.find((m) => m.folder === "Inbox").from = contacts[id].name;
      mount(copy, id, mode);
      check(
        document.body.textContent.includes(prompt.body),
        "prompt not rendered",
      );
      send(pick, id, mode);
      check(!pendingStory(game(), id), "prompt repeated");
      if (next) {
        if (mode === "chat") {
          const button = all().find((b) =>
            b.textContent.startsWith("Lanjut ke "),
          );
          check(button, "broken handoff " + next);
          click(button);
          check(
            document.body.textContent.includes(
              pendingStory(game(), byKey(next).actor)?.body,
            ),
            "wrong recipient",
          );
        }
        walk(game(), next, [...trail, key, pick], channels + "/" + mode);
      } else paths++;
    }
  }
}
window.runCases = async () => {
  // Skip only the simulated typing animation. React events and state updates still run.
  const timeout = window.setTimeout;
  window.setTimeout = (fn, ms, ...args) => {
    if (ms === 950) {
      typing = fn;
      return 0;
    }
    return timeout(fn, ms, ...args);
  };
  while (contacts.length < 24)
    contacts.push({ ...contacts[9], name: "Sales " + contacts.length });
  for (const key of [
    "rush",
    "due",
    "managerCheck",
    "revise",
    "dock",
    "dispatch",
    "coffee",
    "coffeeAgain",
    "photo",
    "album",
    "group",
  ]) {
    for (let v = 0; v < (key === "dispatch" ? 15 : 1); v++) {
      const g = fixture(
        key === "revise"
          ? "Rejected"
          : ["dock", "dispatch"].includes(key)
            ? "Approved"
            : "Submitted",
        v,
      );
      invite(
        g,
        key,
        byKey(key).actor >= 0 &&
          ["coffee", "coffeeAgain", "photo", "album", "group"].includes(key)
          ? undefined
          : g.requests[0],
      );
      walk(g, key, [], "");
    }
    console.log(key + " passed, cumulative paths " + paths);
  }
  for (let id = 0; id < 24; id++) {
    const role = id < 9 ? String(id) : "sales" + (id - 9);
    const pairs = [
      [role],
      ["social", "same"],
      ["lunch", "join"],
      ["lunch", "skip"],
      ["late", "repair"],
      ["thanks"],
      ["break"],
      ["later"],
      ["status"],
      ["deadline"],
      ["promise"],
      ["update"],
      ["close"],
      ["lessons"],
    ];
    if (id === 0) pairs.push(["manager"], ["0", "fast"], ["0", "cheap"]);
    if (id === 2)
      pairs.push(
        ["budi"],
        ["2", "batch"],
        ["help", "cost"],
        ["help", "timing"],
        ["spec"],
      );
    if (id === 5) pairs.push(["5", "priority"]);
    if (id >= 9)
      pairs.push(
        [role, "detail" + (id - 9)],
        ["vendor", "unit"],
        ["vendor", "shipping"],
        ["terms"],
      );
    for (const pair of pairs) {
      label = "contact " + id;
      const g = fixture(
        ["close", "lessons"].includes(pair[0]) ? "Completed" : "Submitted",
        0,
        id < 9 ? id : 2,
      );
      if (["spec", "help"].includes(pair[0])) g.requests[0].item = "Printer";
      mount(g, id);
      if (["late", "status", "deadline", "promise", "update"].includes(pair[0]))
        press("Urusan PR");
      if (["social", "lunch", "thanks", "break", "later"].includes(pair[0]))
        press("Santai");
      for (const key of pair) send(key, id);
    }
  }
  console.log("24 contacts passed");
  label = "trust, tension and repair";
  const friends = fixture();
  friends.dialogue = { 5: { trust: 80, gain: 0, promises: {} } };
  mount(friends, 5);
  send("5", 5);
  check(
    game().messages.at(-1).body === byKey("5").warm,
    "missing warm response",
  );
  send("priority", 5);
  press("Urusan PR");
  send("late", 5);
  press("Santai");
  send("lunch", 5);
  check(
    game().messages.at(-1).body === byKey("lunch").guarded,
    "missing guarded response",
  );
  check(
    !all(".dialogue-options button").some((b) =>
      b.textContent.startsWith(byKey("join").line),
    ),
    "accepted declined lunch",
  );
  for (const key of [
    "mail",
    "help",
    "spec",
    "hold",
    "promise",
    "update",
    "close",
    "lessons",
  ]) {
    mount(
      fixture(["close", "lessons"].includes(key) ? "Completed" : "Submitted"),
      2,
      "mail",
    );
    send(key, 2, "mail");
  }
  for (const f of Object.values(maps))
    for (const p of f.people.split("|").filter(Boolean)) {
      const id = Number(p.split(" ")[0]);
      for (const lunch of [false, true])
        for (const status of ["Submitted", "Completed"]) {
          label = "office " + id + " " + status + " " + lunch;
          const g = fixture(status, 0, id < 9 ? id : 2);
          g.day = lunch ? 2 : 1;
          mount(
            g,
            id,
            "office",
            lunch,
            lunch ? { Stage: 1, Day: 1 } : undefined,
          );
          const social = personal(id, lunch ? 1 : 0);
          const topics = conversation(id, g, lunch, g.requests[0]).topics;
          for (const [a] of topics) press(a[0]);
          press(social.question);
          check(
            document.body.textContent.includes(social.answer),
            "lost personal answer",
          );
          for (const [, b] of topics) {
            press(b[0]);
            check(
              document.body.textContent.includes(b[1]),
              "lost followup answer",
            );
          }
          check(
            !all().some((b) => b.textContent.startsWith(social.question)),
            "repeated personal visit",
          );
        }
    }
  for (const key of Object.keys(officeNames)) {
    const id = Number(key);
    for (const status of [
      "Submitted",
      "Approved",
      "Rejected",
      "Pending Approval",
    ]) {
      label = "office links " + id + " " + status;
      const g = fixture(status, 3, id < 9 ? id : 2);
      const r = g.requests[0];
      mount(g, id, "office");
      const links = referrals(id, r, true);
      for (const link of links) {
        press(link.line);
        check(
          !all().some((b) => b.textContent.startsWith(link.line)),
          "duplicate office link " + link.key,
        );
        officeLinks++;
      }
      const save = game();
      for (const link of links) {
        const target = destination(link.target, r);
        mount(structuredClone(save), target);
        send("answer" + Math.min(9, target), target);
        check(
          coordination(game().messages, r).find((row) => row.contact === target)
            ?.result,
          "missing office answer",
        );
        if (target < 9) {
          mount(structuredClone(save), target, "office");
          send("answer" + target, target, "office");
          check(
            !all().some((b) =>
              b.textContent.startsWith(byKey("answer" + target).line),
            ),
            "repeated office answer",
          );
        }
      }
    }
  }
  console.log("18 office actors passed, links " + officeLinks);
  for (const status of [
    "Draft",
    "Submitted",
    "In Review",
    "RFQ",
    "Pending Approval",
    "Approved",
    "Rejected",
    "Completed",
  ])
    for (let id = 0; id < 24; id++)
      for (let emp = 0; emp < 7; emp++) {
        const g = fixture(status, id % 15, emp);
        const pr = g.requests[0];
        if ([2, 3, 6].includes(id) && id !== emp) continue;
        for (const c of referrals(id, pr)) {
          label = "link " + id + " " + status + " " + emp;
          mount(structuredClone(g), id);
          press("Libatkan rekan");
          send(c.key, id);
          const target = destination(c.target, pr);
          const button = all().find((b) =>
            b.textContent.startsWith("Lanjut ke "),
          );
          check(button, "missing handoff");
          click(button);
          send("answer" + Math.min(9, target), target);
          check(coordination(game().messages, pr)[0]?.result, "open referral");
          click(all(".contacts button")[id]);
          const again = all().find((b) => b.textContent === "Libatkan rekan");
          if (again) {
            click(again);
            check(
              !all(".dialogue-options button").some((b) =>
                b.textContent.startsWith(c.line),
              ),
              "repeated referral",
            );
          }
          seq++;
        }
      }
  label = "new referral after answering another sender";
  mount(fixture(), 0);
  for (const source of [0, 2]) {
    click(all(".contacts button")[source]);
    press("Libatkan rekan");
    send("link5", source);
    click(all().find((b) => b.textContent.startsWith("Lanjut ke ")));
    send("answer5", 5);
  }
  check(
    coordination(game().messages, game().requests[0]).every((r) => r.result),
    "unanswered second sender",
  );
  label = "history after reload";
  const source = fixture();
  invite(source, "rush", source.requests[0]);
  const page2 = source.messages[0];
  const normal = {
    contact: 0,
    mine: false,
    is_read: true,
    minute: 490,
    day: 1,
  };
  http.defaults.adapter = async (config) => ({
    status: 200,
    config,
    data: {
      success: true,
      meta: { total_pages: 2 },
      data: config.url.endsWith("/messages")
        ? config.params.page === 1
          ? Array.from({ length: 100 }, (_, i) => ({
              ...normal,
              body: "pesan " + i,
            }))
          : [
              {
                ...normal,
                contact: 2,
                dialogue_key: page2.key,
                topic: page2.topic,
                body: page2.body,
              },
            ]
        : [],
    },
  });
  const loaded = await communications("dialogue-browser");
  check(loaded.messages.length === 101, "history truncated");
  mount({ ...source, messages: loaded.messages }, 2);
  send("split", 2);
  check(pendingStory(game(), 1)?.key === "freight", "lost history");
  label = "overlapping social and work decisions";
  const overlap = fixture();
  invite(overlap, "due", overlap.requests[0]);
  invite(overlap, "coffee");
  mount(overlap, 5);
  send("honest", 5);
  send("taste", 5);
  check(!pendingStory(game(), 5), "repeated coffee");
  label = "two referrals to the same unloading schedule";
  const truck = fixture("Approved");
  invite(truck, "dispatch", truck.requests[0]);
  invite(truck, "dock", truck.requests[0]);
  mount(truck, 9);
  send("dockteam", 9);
  mount(game(), 4);
  send("slots", 4);
  check(
    game().messages.filter((m) => m.key === "truck").length === 1,
    "duplicate logistics prompt",
  );
  mount(game(), 8);
  send("line", 8);
  check(!pendingStory(game(), 8), "truck decision repeated");
  label = "commitment after reload";
  const multiple = fixture();
  multiple.requests.push({
    ...multiple.requests[0],
    id: "PR-1002",
    item: "Printer",
  });
  mount(multiple, 2);
  press("Urusan PR");
  send("promise", 2);
  const tomorrow = JSON.parse(JSON.stringify(game()));
  for (const state of [game(), fixture("Rejected")]) {
    mount(state, 2, "mail");
    check(
      !all("dialog button").some((b) =>
        b.textContent.startsWith(byKey("promise").line),
      ),
      "invalid promise in mail",
    );
  }
  tomorrow.day++;
  morningMessages(tomorrow);
  morningMessages(tomorrow);
  check(
    tomorrow.messages.filter((m) => m.body.includes("janji kasih kabar"))
      .length === 1,
    "duplicate reminder",
  );
  mount(tomorrow, 2);
  const selectTopic = (value) => {
    const field = document.querySelector('[aria-label="Topik permintaan"]');
    field.value = value;
    flushSync(() =>
      field.dispatchEvent(new Event("change", { bubbles: true })),
    );
    check(field.value === value, "request selector did not switch");
    // Urusan PR always has manual updates. Only Percakapan suggests reminders.
    press("Percakapan");
  };
  selectTopic("PR-1002");
  check(
    !all(".dialogue-options button").some((b) =>
      b.textContent.startsWith(byKey("update").line),
    ),
    "wrong PR for reminder",
  );
  selectTopic("PR-1001");
  send("update", 2);
  check(
    game().messages.at(-1).body.includes("sesuai janji"),
    "lost commitment",
  );
  for (let id = 0; id < 24; id++) {
    label = "mail to chat " + id;
    const g = fixture("Approved", id % 15, 2);
    g.emails[0].from = contacts[id].name;
    for (const c of referrals(id, g.requests[0]).slice(0, 2)) {
      mount(structuredClone(g), id, "mail");
      send(c.key, id, "mail");
      const target = destination(c.target, g.requests[0]);
      mount(game(), target);
      send("answer" + Math.min(9, target), target);
      check(
        coordination(game().messages, g.requests[0])[0]?.result,
        "mail not answered",
      );
    }
  }
  const missing = catalogue.filter((c) => !seen.has(c.key)).map((c) => c.key);
  check(!missing.length, "unvisited " + missing);
  console.log(
    JSON.stringify({ entries: seen.size, paths, referrals: seq, clicks }),
  );
};

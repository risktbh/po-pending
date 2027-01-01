import assert from "node:assert/strict";
import catalogue from "../backend/internal/server/choices.json" with { type: "json" };
export async function runMonth(p, world) {
  const byKey = (k) => catalogue.find((c) => c.key === k);
  const profile = () => world()?.career.profile;
  const wait = async (check, why) => {
    for (let i = 0; i < 200; i++) {
      if (check()) return;
      await p.waitForTimeout(125);
    }
    throw Error(why);
  };
  const saved = async () => {
    await p.locator('.task [aria-label="Saved"]').waitFor();
  };
  const start = async () => {
    await saved();
    await p.locator(".task>button").first().click();
  };
  const app = async (name) => {
    await start();
    await p.locator(".start .grid").getByText(name, { exact: true }).click();
  };
  const active = p.locator(".active");
  const btn = (text) =>
    active.getByRole("button", { name: text, exact: true }).first();
  const click = (text) => p.getByText(text, { exact: true }).first().click();
  const contacts = p.locator(".contacts button");
  const log = p.locator(".log");
  const options = p.locator(".active .dialogue-options button");
  const send = async (key) => {
    const line = byKey(key).line;
    const count = await log.locator("p.mine").count();
    await options.filter({ hasText: line }).first().click();
    await log.locator("p.mine").nth(count).filter({ hasText: line }).waitFor();
    await p
      .locator(".active .dialogue-options button:enabled")
      .first()
      .waitFor();
    await saved();
    const reply = await log.locator("p").last().innerText();
    assert.ok(
      reply &&
        !reply.includes(line) &&
        !/belum tersedia|sudah lewat|Sudah kita bahas/.test(reply),
      reply,
    );
  };
  const follow = async () => {
    for (let turn = 0; turn < 6; turn++) {
      const texts = await options.allTextContents();
      const pick = catalogue.find(
        (c) => c.scene && texts.some((t) => t.startsWith(c.line)),
      );
      if (!pick) return;
      await send(pick.key);
      console.log("decision", pick.key);
      if (!pick.next) return;
      await active
        .getByRole("button", { name: /^Lanjut ke / })
        .first()
        .click();
    }
    throw Error("dialogue cycle");
  };
  const checkBudget = (day) => {
    const b = world().budget;
    assert.equal(
      b.available_budget + b.committed_amount + b.spent_amount,
      b.total_budget,
    );
    assert.equal(b.total_budget, day <= 20 ? 150000000 : 300000000);
    assert.equal(
      b.committed_amount,
      world()
        .orders.filter((o) => !o.verified)
        .reduce((s, o) => s + o.total_amount, 0),
    );
    assert.equal(
      b.spent_amount,
      world()
        .orders.filter((o) => o.verified)
        .reduce((s, o) => s + o.total_amount, 0),
    );
  };
  const reload = async (day, closed = false) => {
    await saved();
    await p.reload();
    await click("Continue");
    await p
      .locator('[title="Working day ' + day + ' of 120"]')
      .waitFor({ state: "attached" });
    // Opening a closed save is read-only, so the taskbar says Connected until the next write.
    if (closed) {
      await p
        .getByRole("dialog", { name: new RegExp("^Workday " + day + " ") })
        .waitFor();
      await p
        .locator(".task")
        .getByText(/^(Connected|Saved)$/)
        .first()
        .waitFor();
    } else await saved();
    assert.equal(profile().Day, day);
    checkBudget(day);
  };
  const review = async (pr, steps) => {
    await app("ProcureERP");
    await btn("Purchase Requests").click();
    await active.getByRole("searchbox").fill(pr);
    await btn(pr).click();
    await saved();
    for (const step of steps) {
      await btn("Set " + step).click();
      await saved();
      await active
        .locator("mark")
        .filter({ hasText: new RegExp("^" + step + "$") })
        .first()
        .waitFor();
    }
  };
  const closeDay = async (day) => {
    await start();
    await click("End Workday");
    await p.getByRole("button", { name: "Confirm", exact: true }).click();
    await wait(() => profile()?.Closed === day, "missing daily review D" + day);
    await saved();
    checkBudget(day);
    console.log(
      "D" + day,
      "closed",
      profile().XP,
      "XP, salary",
      profile().SalaryTotal,
      "budget",
      world().budget.available_budget,
    );
  };
  await wait(() => profile()?.Day === 1, "no game");
  const first = world().orders[0].total_amount;
  const receiptDay = Math.max(5, world().office.shipments[0]?.eta ?? 5);
  let supplier = 9;
  const answered = new Set();
  for (let day = 1; day <= 30; day++) {
    if (day > 1) {
      await click("Start next working day");
      await wait(() => profile()?.Day === day, "next day " + day);
      await saved();
    }
    if ([6, 11, 16, 21, 26].includes(day)) await reload(day);
    await p.getByTitle("Game speed 4×").click();
    if (day === receiptDay) await review("PR-1001", ["Completed"]);
    if (day === 8) await review("PR-1002", ["Rejected", "Draft"]);
    if (day === 9) await review("PR-1002", ["Submitted", "In Review", "RFQ"]);
    if ([12, 17, 22, 27, 30].includes(day)) {
      const code = 1020 + day - 1 + Math.floor(day / 4);
      await review("PR-" + code, ["In Review", "RFQ"]);
    }
    if (day === 1) {
      await app("OfficeChat");
      await contacts.nth(10).click();
      await follow();
    }
    await app("OfficeChat");
    if (day <= 9) {
      await contacts.nth(day - 1).click();
      await btn("Santai").click();
      await send("thanks");
    }
    const person =
      day > 1 && day % 5 <= 1 ? 5 : supplier < 24 ? supplier++ : day % 9;
    await contacts.nth(person).click();
    if (person === 5 && day % 5 <= 1) {
      await p.getByLabel("Topik permintaan").selectOption("PR-1002");
      if (day % 5 === 1) {
        await log
          .getByText(/janji.*PR-1002/)
          .first()
          .waitFor();
        await send("update");
        assert.match(await log.locator("p").last().innerText(), /sesuai janji/);
      } else if (day < 30) await send("promise");
      else await send("status");
    } else if (person >= 9) {
      await send("sales" + (person - 9));
      await send("detail" + (person - 9));
    } else {
      await btn("Santai").click();
      await send("social");
      if (await options.filter({ hasText: byKey("same").line }).count())
        await send("same");
    }
    if ([3, 8, 13, 18, 23, 28].includes(day)) {
      await p.waitForFunction(
        () => document.querySelector(".hud time")?.textContent >= "09:16",
        null,
        { timeout: 40000 },
      );
      await contacts.nth(4).click();
      await btn("Santai").click();
      await send("thanks");
      for (let id = 0; id < 9; id++) {
        await contacts.nth(id).click();
        if (
          await active.getByText("Menunggu jawaban", { exact: true }).count()
        ) {
          const prompt = await active
            .locator(".grow p[aria-live=polite]")
            .innerText();
          assert.ok(
            !answered.has(prompt),
            "Repeated answered prompt: " + prompt,
          );
          answered.add(prompt);
          await follow();
          break;
        }
      }
    }
    if (day === 20 || day === 30)
      await p.screenshot({ path: "screens/month-" + day + ".png" });
    await closeDay(day);
    if (day >= receiptDay) assert.equal(world().budget.spent_amount, first);
    if (day >= 20) assert.ok(profile().SalaryTotal > 0);
  }
  await reload(30, true);
  assert.equal(profile().Closed, 30);
  await p.screenshot({ path: "screens/month-summary.png" });
  console.log("PASS 30 Standard days, reload and finance");
}

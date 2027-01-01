import { useState } from "react";
import { Dialog, Search, Select, Empty } from "../components/ui";
import { useGame, editGame, openApp, objective, notify } from "../game/store";
import { priorities, type Email } from "../game/model";
import { online } from "../api/client";
import { message, respond, matchChoice, canPromise } from "../game/choices";
import { pendingStory, decisions } from "../game/stories";
import { availableLinks } from "../game/network";
import { Coordination } from "./Coordination";
import { contacts, clock, rp } from "../game/data";
export default function Mail() {
  const game = useGame((g) => g);
  const separator = "\n\n— Pesan diteruskan —\n";
  const mails = useGame((g) => g.emails),
    requests = useGame((g) => g.requests),
    step = useGame((g) => g.step);
  const [folder, change] = useState(
      step === 1 ? (mails.find((m) => m.id === 0)?.folder ?? "Inbox") : "Inbox",
    ),
    [q, search] = useState(""),
    [priority, filter] = useState("All priorities"),
    [id, select] = useState(-1),
    [draft, set] = useState<Email>(),
    [preview, view] = useState(false);
  const mail = mails.find((m) => m.id === id),
    pr = mail?.pr === undefined ? null : requests[mail.pr];
  const partner = contacts.findIndex(
    (c) => c.name === (mail?.from === "Me" ? mail.to : mail?.from),
  );
  const list = mails.filter(
    (m) =>
      (folder === "Starred" ? m.star : m.folder === folder) &&
      [m.subject, m.body, m.from, m.to].join(" ").toLowerCase().includes(q) &&
      (priority === "All priorities" ||
        (m.pr !== undefined && requests[m.pr].priority === priority)),
  );
  function update(m: Email, data: Partial<Email>) {
    editGame((g) => {
      Object.assign(
        g.emails.find((v) => v.id === m.id)!,
        data,
      );
    });
  }
  function read(m: Email) {
    if (m.folder === "Drafts") return set(m);
    select(m.id);
    if (!m.read)
      editGame((g) => {
        g.stats.read++;
      });
    update(m, { read: true });
    if (m.id === 0) objective(1);
  }
  function compose(kind = "") {
    set({
      id: Date.now(),
      parent: kind ? mail?.rid : undefined,
      action: kind === "Re: " ? "reply" : "forward",
      to: kind === "Re: " ? mail!.from : "",
      from: "Me",
      folder: "Drafts",
      read: true,
      star: false,
      subject: kind ? kind + mail!.subject : "",
      body: kind === "Fwd: " ? separator + mail!.body : "",
      pr: kind ? mail?.pr : undefined,
    });
  }
  const to = contacts.findIndex((c) => c.name === draft?.to);
  const request = draft?.pr === undefined ? undefined : requests[draft.pr];
  const selectedLine = draft?.body.split(separator)[0] ?? "";
  const quoted = draft?.body.slice(selectedLine.length) ?? "";
  const story =
    to >= 0 && request ? pendingStory(game, to, request.id) : undefined;
  const templates =
    request?.status === "Completed"
      ? ["close", "lessons", "thanks"]
      : [
          ...(story?.topic ? decisions(story, game).map((v) => v.key) : []),
          ...(request && to >= 0
            ? availableLinks(game, to, request)
                .slice(0, 2)
                .map((c) => c.key)
            : []),
          "mail",
          "help",
          ...(request
            ? [
                "spec",
                "hold",
                ...(to >= 0 && to < 9
                  ? [
                      ...(canPromise(game, to, request) ? ["promise"] : []),
                      "update",
                    ]
                  : []),
              ]
            : ["thanks"]),
        ];
  function store(folder: string) {
    editGame((g) => {
      if (folder === "Sent" && !online && to >= 0) {
        const answer = respond(g, to, selectedLine);
        if (answer)
          g.messages.push(
            {
              contact: to,
              key: matchChoice(selectedLine)?.key,
              topic: request?.id,
              day: g.day,
              mine: true,
              read: true,
              time: clock(g.minute),
              body: selectedLine,
            },
            {
              contact: to,
              mine: false,
              read: false,
              time: clock(g.minute),
              body: answer,
            },
          );
      }
      g.emails = [
        { ...draft!, folder },
        ...g.emails.filter((v) => v.id !== draft!.id),
      ];
    });
    change(folder);
    select(-1);
    set(undefined);
    notify(
      folder === "Sent" ? "Email terkirim." : "Draf tersimpan.",
      "MailBox",
      "Email",
    );
  }
  return (
    <div className="stack">
      <div className="row">
        <button className="gold" onClick={() => compose()}>
          Compose
        </button>
        <Search on={search} />
        <Select
          label="Priority"
          items={["All priorities", ...priorities]}
          value={priority}
          on={filter}
        />
      </div>
      <div className="split">
        <nav className="stack">
          {["Inbox", "Starred", "Sent", "Drafts", "Archive", "Trash"].map(
            (f) => (
              <button
                key={f}
                className={folder === f ? "green" : ""}
                onClick={() => {
                  change(f);
                  select(-1);
                }}
              >
                {f}
              </button>
            ),
          )}
        </nav>
        <div className="mailList">
          {list.map((m) => (
            <div className="flex" key={m.id}>
              <button
                aria-label="Star email"
                onClick={() => update(m, { star: !m.star })}
              >
                {m.star ? "★" : "☆"}
              </button>
              <button
                className={
                  "grow block text-left " +
                  (id === m.id ? "gold " : "") +
                  (step === 1 && m.id === 0 ? "target" : "")
                }
                onClick={() => read(m)}
              >
                <b>
                  {m.read ? "" : "● "}
                  {m.from === "Me" ? m.to : m.from}
                </b>
                <br />
                {m.subject}
              </button>
            </div>
          ))}
          {!list.length && <Empty>No messages</Empty>}
        </div>
        <div className="stack grow">
          {mail ? (
            <>
              <h2>{mail.subject}</h2>
              <b>
                {mail.from} → {mail.to}
              </b>
              <p className="whitespace-pre-line">{mail.body}</p>
              {pr && <Coordination request={pr} />}
              {pr && (
                <div className="row">
                  <button onClick={() => view(true)}>▤ {pr.id}.pdf</button>
                  {partner >= 0 && (
                    <button
                      onClick={() => openApp("OfficeChat", partner, pr.id)}
                    >
                      Bahas dengan {contacts[partner].name}
                    </button>
                  )}
                  <button
                    className={step === 2 ? "target" : "green"}
                    onClick={() => openApp("ProcureERP", mail.pr)}
                  >
                    Open {pr.id} in ProcureERP
                  </button>
                </div>
              )}
              <div className="row">
                {mail.from !== "Me" &&
                  ["Reply", "Forward"].map((v, i) => (
                    <button
                      key={v}
                      onClick={() => compose(i ? "Fwd: " : "Re: ")}
                    >
                      {v}
                    </button>
                  ))}
                <button onClick={() => update(mail, { read: !mail.read })}>
                  Mark {mail.read ? "unread" : "read"}
                </button>
                {["Archive", "Trash", "Inbox"]
                  .filter((f) => f !== mail.folder)
                  .map((f) => (
                    <button
                      key={f}
                      onClick={() => {
                        update(mail, { folder: f });
                        select(-1);
                      }}
                    >
                      {f}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <Empty>Select an email to read</Empty>
          )}
        </div>
      </div>
      {preview && pr && (
        <Dialog title={pr.id} close={() => view(false)}>
          {pr.item} × {pr.qty} · {rp(pr.budget)}
        </Dialog>
      )}
      {draft && (
        <Dialog title="Compose" close={() => set(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              store("Sent");
            }}
          >
            {draft.action === "reply" ? (
              <b>Kepada {draft.to}</b>
            ) : (
              <select
                required
                aria-label="Kepada"
                value={draft.to}
                onChange={(e) =>
                  set({ ...draft, to: e.target.value, body: quoted })
                }
              >
                <option value="">Pilih penerima</option>
                {contacts.map((c, i) => (
                  <option key={i} value={c.name}>
                    {c.name} · {c.department}
                  </option>
                ))}
              </select>
            )}
            {draft.subject.startsWith("Re: ") ||
            draft.subject.startsWith("Fwd: ") ? (
              <b>{draft.subject}</b>
            ) : (
              <select
                required
                aria-label="Subjek"
                value={draft.subject}
                onChange={(e) => {
                  const subject = e.target.value;
                  set({ ...draft, subject, body: "" });
                }}
              >
                <option value="">Pilih subjek</option>
                {[
                  "Koordinasi pengadaan",
                  "Permintaan bantuan",
                  "Tindak lanjut dokumen",
                  draft.subject,
                ]
                  .filter((v, i, a) => v && a.indexOf(v) === i)
                  .map((v) => (
                    <option key={v}>{v}</option>
                  ))}
              </select>
            )}
            {story?.topic && <p>{story.body}</p>}
            <b>Pilih isi email</b>
            {templates.map((k) => {
              const line = message(k, request);
              return (
                <button
                  key={k}
                  type="button"
                  className={selectedLine === line ? "green" : ""}
                  onClick={() => set({ ...draft, body: line + quoted })}
                >
                  {line}
                </button>
              );
            })}
            {draft.body && <p className="whitespace-pre-line">{draft.body}</p>}
            <button
              className="green"
              disabled={
                !draft.to ||
                !selectedLine ||
                !draft.subject ||
                Boolean(
                  !templates.some((k) => message(k, request) === selectedLine),
                )
              }
            >
              Send
            </button>
            <button type="button" onClick={() => store("Drafts")}>
              Save draft
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}

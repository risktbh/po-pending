import { readFileSync, writeFileSync } from "node:fs";
const routes = [
  ...readFileSync("internal/server/routes.go", "utf8").matchAll(
    /"((?:GET|POST|PUT|PATCH|DELETE) [^"]+)"/g,
  ),
].map((m) => m[1]);
routes.push(
  "GET /version",
  "GET /auth/me",
  ...["login", "register", "guest", "upgrade", "logout", "refresh"].map(
    (p) => "POST /auth/" + p,
  ),
);
const s = { type: "string" },
  id = { ...s, format: "uuid" },
  n = { type: "integer" },
  b = { type: "boolean" },
  obj = { type: "object" },
  arr = (items) => ({ type: "array", items }),
  shape = (properties, required = []) => ({
    ...obj,
    properties,
    required,
    additionalProperties: false,
  }),
  ref = (name) => ({ $ref: "#/components/schemas/" + name });
const Success = {
  ...obj,
  required: ["success", "data"],
  properties: {
    success: { const: true },
    data: {},
    meta: shape({ limit: n, page: n, total: n, total_pages: n }),
  },
  example: {
    success: true,
    data: { current_day: 1, current_minute: 480, version: 1 },
  },
};
const ErrorBody = shape({
  success: { const: false },
  error: shape({ code: s, message: s, details: arr(s) }),
});
const note = shape(
  {
    code: n,
    body: { ...s, maxLength: 10000 },
    color: { ...s, pattern: "^#[a-fA-F0-9]{6}$" },
    x: n,
    y: n,
    pinned: b,
    checklist: b,
    done: arr(n),
  },
  ["color"],
);
const creds = shape(
  {
    username: { ...s, minLength: 3, maxLength: 32 },
    email: { ...s, format: "email" },
    password: { ...s, minLength: 8, maxLength: 72, format: "password" },
  },
  ["username", "email", "password"],
);
const schemas = {
  Success,
  ErrorBody,
  Note: note,
  Credentials: creds,
  Save: {
    ...obj,
    properties: {
      id,
      version: n,
      slot_number: n,
      current_day: n,
      current_minute: n,
      save_name: s,
      is_paused: b,
    },
  },
  Bootstrap: {
    allOf: [
      ref("Save"),
      {
        ...obj,
        properties: {
          player: obj,
          budget: obj,
          layout: obj,
          unread_messages: n,
          unread_email: n,
          unread_notifications: n,
          pending_requests: n,
        },
      },
    ],
  },
  Session: shape({ user: obj, access_token: s }),
};
const paths = {};
const input = (p, method) => {
  if (method === "GET" || method === "DELETE") return;
  if (p === "/settings")
    return shape({
      wallpaper: { enum: ["Jakarta", "Office", "Sage"] },
      scale: { ...n, minimum: 85, maximum: 120 },
      speed: { enum: [1, 2, 4] },
      text: { ...n, minimum: 12, maximum: 20 },
      volume: { ...n, minimum: 0, maximum: 100 },
      sound: b,
      reduced: b,
      dnd: b,
    });
  if (p === "/auth/login") return { ...creds, required: ["email", "password"] };
  if (["/auth/upgrade", "/auth/register"].includes(p))
    return ref("Credentials");
  if (p === "/saves")
    return {
      ...shape(
        {
          slot: { enum: [1, 2, 3] },
          campaign: { enum: ["legacy", "standard", "quick", "endless"] },
          intern: b,
          name: { ...s, maxLength: 24 },
          difficulty: { enum: ["Relaxed", "Normal", "Challenging"] },
          avatar: { ...n, minimum: 0, maximum: 7 },
          import: shape({ step: n, read: arr(n), notes: arr(ref("Note")) }),
        },
        ["slot", "name", "difficulty"],
      ),
      example: { slot: 1, name: "Ayu", avatar: 1, difficulty: "Normal" },
    };
  if (p.endsWith("/profile") || p.endsWith("{saveId}"))
    return shape({ name: s, avatar: n }, ["name"]);
  if (p.endsWith("/speed"))
    return shape({ speed: { enum: [1, 2, 4] } }, ["speed"]);
  if (p.endsWith("/compare"))
    return shape({ ids: { ...arr(id), minItems: 2, maxItems: 3 } }, ["ids"]);
  if (p.endsWith("/select-path"))
    return shape({ Path: { enum: ["Management", "Specialist"] }, Confirm: b }, [
      "Path",
      "Confirm",
    ]);
  if (p.endsWith("/new-game-plus"))
    return shape({ Slot: n, Confirm: b }, ["Slot", "Confirm"]);
  if (p.endsWith("/continue-endless") || p.endsWith("/break"))
    return shape({ Confirm: b });
  if (/\/(world|meetings|attendance|desk|pantry|canteen)\b/.test(p))
    return shape(
      {
        X: n,
        Y: n,
        Facing: n,
        Look: n,
        Index: n,
        Qty: n,
        SKU: n,
        Floor: s,
        Track: s,
        To: s,
        Item: s,
        Order: s,
        Answer: s,
        Action: s,
        Decor: arr(s),
        Enabled: b,
        Guide: b,
      },
      [],
    );
  if (p.endsWith("/wallet/preferences")) return shape({ Enabled: b });
  if (p.endsWith("/assignments") || p.endsWith("/reassign"))
    return shape({ Member: s, Request: s, Priority: n });
  if (p.endsWith("/evaluate")) return shape({ Request: s });
  if (p.includes("/specialist/") && p.endsWith("/submit"))
    return shape({ Strategy: s });
  if (p.endsWith("/negotiations"))
    return shape({ quotation_id: id, target: n }, ["quotation_id"]);
  if (p.endsWith("/message"))
    return shape({ Message: { ...s, maxLength: 500 } }, ["Message"]);
  if (p.endsWith("/preview") || p.endsWith("/offer"))
    return shape(
      { Strategy: s, Price: n, Quantity: n, Freight: n, Justification: s },
      ["Strategy"],
    );
  if (p.endsWith("/events/story"))
    return shape({ Code: { enum: [1, 2, 6, 17, 23, 25, 39] } }, ["Code"]);
  if (p.endsWith("/resolve"))
    return shape({ Choice: { ...n, minimum: 0 } }, ["Choice"]);
  if (p.endsWith("/ai/preferences"))
    return shape({
      Mode: { enum: ["RULE_BASED", "AUTO", "AI_ASSISTED"] },
      External: b,
      Adaptive: b,
      Frequency: { enum: ["Low", "Normal"] },
    });
  if (p.endsWith("/review"))
    return shape({
      status: {
        enum: [
          "Submitted",
          "In Review",
          "RFQ",
          "Pending Approval",
          "Approved",
          "Rejected",
          "Completed",
          "Draft",
        ],
      },
      vendor: n,
    });
  if (p.includes("/emails")) {
    if (p.endsWith("/read") || p.endsWith("/star"))
      return shape({ value: b }, ["value"]);
    if (p.endsWith("/folder"))
      return shape(
        { folder: { enum: ["Inbox", "Sent", "Drafts", "Archive", "Trash"] } },
        ["folder"],
      );
    return shape({
      code: n,
      to: s,
      subject: s,
      body: s,
      folder: { enum: ["Sent", "Drafts"] },
    });
  }
  if (p.endsWith("/conversations"))
    return shape({ employee: id, supplier: id });
  if (p.endsWith("/messages"))
    return shape({ body: { ...s, maxLength: 2000 } }, ["body"]);
  if (p.includes("/calendar"))
    return shape({ date: { ...s, format: "date" }, label: s, at: s, rid: id }, [
      "date",
      "label",
    ]);
  if (p.includes("/notes")) return ref("Note");
  if (p.includes("/files") && method === "PATCH")
    return shape({ name: s }, ["name"]);
  if (p.endsWith("/desktop-layout"))
    return shape({ positions: obj, windows: arr(obj), recent: arr(s) }, [
      "positions",
      "windows",
      "recent",
    ]);
  if (p.endsWith("/notifications"))
    return shape({ body: s, kind: s, app: s }, ["body", "kind", "app"]);
};
for (const route of [...routes, "GET /health", "GET /ready"]) {
  const [method, raw] = route.split(" "),
    system = ["/health", "/ready"].includes(raw),
    p = raw.replace(/:(\w+)/g, "{$1}"),
    path = (system ? "" : "/api/v1") + p;
  const auth = p.startsWith("/auth/"),
    cookie = ["/auth/refresh", "/auth/logout"].includes(p);
  const security =
    system ||
    p === "/version" ||
    (auth && !["/auth/upgrade", "/auth/me"].includes(p))
      ? cookie
        ? [{ refresh: [] }]
        : []
      : [{ bearer: [] }];
  const mutation =
    method !== "GET" &&
    p.includes("{saveId}") &&
    !/(compare|preview|message)$/.test(p);
  const params = Array.from(p.matchAll(/{(\w+)}/g), (m) => ({
    name: m[1],
    in: "path",
    required: true,
    schema:
      m[1] === "day"
        ? n
        : m[1] === "id" &&
            /\/(world|meetings|skills|shop|inventory|team|career|missions|achievements|specialist|kpis)\//.test(
              p,
            )
          ? s
          : id,
  }));
  if (mutation)
    params.push({
      name: "If-Match",
      in: "header",
      required: true,
      schema: n,
      description: "Current save version as decimal digits",
    });
  if (mutation || route === "POST /saves")
    params.push({
      name: "Idempotency-Key",
      in: "header",
      required:
        /\/(world|meetings|attendance|desk|pantry|canteen|career|skills|shop|inventory|wallet|missions|achievements|team|specialist|negotiations|events|ai|player\/actions|quotations\/\{id\}\/renew)\b/.test(
          p,
        ),
      schema: id,
    });
  if (cookie)
    params.push({
      name: "X-PO-CSRF",
      in: "header",
      required: true,
      schema: { const: "1" },
    });
  const career =
    /\/(world|meetings|attendance|desk|pantry|canteen|progression|career|skills|performance|achievements|missions|wallet|salary|bonuses|shop|inventory|team|specialist)\b/.test(
      p,
    ) && !p.includes("/analytics/");
  const simulation =
    /\/(negotiations|npcs|relationships|events|event-chains|market|simulation|ai|player\/wellbeing)\b/.test(
      p,
    );
  const list =
    method === "GET" &&
    p.includes("{saveId}/") &&
    !/(simulation|wellbeing|relationship|availability|preferences|usage|status|}|bootstrap|player|statistics|clock|tutorial|desktop-layout|finance\/budget|analytics\/(overview|performance))$/.test(
      p,
    );
  if (list && !simulation && !career)
    for (const [name, schema] of Object.entries({
      page: { ...n, minimum: 1 },
      limit: { ...n, minimum: 1, maximum: 100 },
      search: s,
      priority: s,
      status: s,
      department_id: id,
      folder: s,
      category: s,
      sort_by: {
        enum: "created_at deadline_day request_day pr_number title priority status estimated_budget rating company_name name day code".split(
          " ",
        ),
      },
      sort_order: { enum: ["asc", "desc"] },
    }))
      params.push({ name, in: "query", schema });
  const payload = input(p, method);
  const noContent = route === "DELETE /saves/:saveId" || p === "/auth/logout";
  const model =
    mutation || p.endsWith("bootstrap") || p.endsWith("/clock")
      ? ref("Bootstrap")
      : p === "/saves"
        ? method === "GET"
          ? arr(ref("Save"))
          : ref("Save")
        : auth && p !== "/auth/me"
          ? ref("Session")
          : career
            ? {}
            : list || p.endsWith("compare") || p.endsWith("/event-chains/{id}")
              ? arr(obj)
              : system || p === "/version"
                ? s
                : obj;
  const responses = {};
  const status = noContent
    ? 204
    : ["POST /auth/register", "POST /auth/guest", "POST /saves"].includes(route)
      ? 201
      : 200;
  responses[status] = {
    description: "Successful operation",
    ...(!noContent && {
      content: {
        "application/json": {
          schema: { allOf: [ref("Success"), { properties: { data: model } }] },
        },
      },
    }),
  };
  for (const [code, description] of Object.entries({
    400: "Invalid input",
    401: "Session expired",
    403: "Origin or CSRF rejected",
    404: "Resource missing or outside this save",
    409: "Stale version, duplicate or invalid transition",
    422: "Validation failed",
    429: "Too many requests",
    500: "Internal error",
  }))
    responses[code] = {
      description,
      content: {
        "application/json": {
          schema: ref("ErrorBody"),
          example: {
            success: false,
            error: {
              code: code === "409" ? "STALE_VERSION" : "REQUEST_FAILED",
              message: description,
              details: [],
            },
          },
        },
      },
    };
  const tag = p.split("/")[p.includes("{saveId}/") ? 3 : 1];
  const op = {
    tags: [tag],
    summary: method + " " + p,
    description: mutation
      ? "Apply this change to the owned save. Use the returned version for the next write."
      : career
        ? "Save-specific operation. See docs/CAREER_API.md and docs/WORLD_PERSISTENCE.md."
        : simulation
          ? "Read the owned save simulation. See docs/PHASE_4_API.md for examples."
          : list
            ? "Read a page of " +
              tag +
              " in this save. Filter values must match the selected resource."
            : "Access " + tag + " through " + p + ".",
    security,
    parameters: params,
    responses,
  };
  if (payload)
    op.requestBody = {
      required: !p.endsWith("/review"),
      content: { "application/json": { schema: payload } },
    };
  (paths[path] ??= {})[method.toLowerCase()] = op;
}
const spec = {
  openapi: "3.1.0",
  info: {
    title: "PO Pending",
    version: "1.0.0-rc.1",
    description:
      "All times are Jakarta game minutes. Money is integer IDR. Save mutations require If-Match. See collection for working examples.",
  },
  servers: [{ url: "http://localhost:8080" }],
  paths,
  components: {
    schemas,
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      refresh: { type: "apiKey", in: "cookie", name: "po_refresh" },
    },
  },
};
writeFileSync("docs/openapi.yaml", JSON.stringify(spec, null, 2));
console.log(routes.length + 2, "operations");

const coll = {
  info: {
    name: "PO Pending • First workday",
    schema:
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  variable: [{ key: "base", value: "http://localhost:8080/api/v1" }],
  item: [],
};
function step(name, method, path, body, script = "") {
  const header = [{ key: "Content-Type", value: "application/json" }];
  if (path !== "auth/guest")
    header.push({ key: "Authorization", value: "Bearer {{token}}" });
  if (method !== "GET" && path.includes("{{save}}"))
    header.push(
      { key: "If-Match", value: "{{version}}" },
      { key: "Idempotency-Key", value: "{{$guid}}" },
    );
  coll.item.push({
    name,
    request: {
      method,
      url: "{{base}}/" + path,
      header,
      ...(body && { body: { mode: "raw", raw: JSON.stringify(body) } }),
    },
    event: [
      {
        listen: "test",
        script: {
          type: "text/javascript",
          exec: [
            "pm.response.to.be.success;",
            "const d = pm.response.json().data;",
            "const put=(k,v)=>pm.collectionVariables.set(k,v);",
            'if(d.version) put("version", d.version);',
            script,
          ],
        },
      },
    ],
  });
}
const root = "saves/{{save}}/";
step("Guest", "POST", "auth/guest", null, 'put("token",d.access_token)');
step(
  "Create career",
  "POST",
  "saves",
  { name: "Ayu", slot: 1, avatar: 2, difficulty: "Normal" },
  'put("save",d.id)',
);
step("Bootstrap", "GET", root + "bootstrap");
step("Clock in", "POST", root + "clock/start");
step("Inbox", "GET", root + "emails?folder=Inbox", null, 'put("mail",d[0].id)');
step("Read email", "PATCH", root + "emails/{{mail}}/read", { value: true });
step(
  "Requests",
  "GET",
  root + "purchase-requests?priority=urgent",
  null,
  'put("pr",d[0].id)',
);
step("Review", "POST", root + "purchase-requests/{{pr}}/review", {});
step(
  "Vendors",
  "GET",
  root + "suppliers",
  null,
  'd.slice(0,3).forEach((v,i)=>put("v"+i,v.id))',
);
step("Compare", "POST", root + "suppliers/compare", {
  ids: ["{{v0}}", "{{v1}}", "{{v2}}"],
});
step(
  "Contacts",
  "GET",
  root + "conversations",
  null,
  'put("chat",d.find(c=>c.code===0).id)',
);
step("Send message", "POST", root + "conversations/{{chat}}/messages", {
  body: "Pagi Pak, bisa cek PR-1001?",
});
step("Save", "POST", root + "checkpoint");
step("Reload", "GET", root + "bootstrap");
step("End workday", "POST", root + "clock/end-day");
step("Read report", "GET", root + "daily-reports/1");
step("Next working day", "POST", root + "clock/next-day");
writeFileSync(
  "docs/po-pending.postman_collection.json",
  JSON.stringify(coll, null, 2),
);

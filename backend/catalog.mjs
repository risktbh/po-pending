// Regenerate the catalog snapshot from the original Phase 1 fixtures.
import { writeFileSync } from "node:fs";
import {
  staff,
  contacts,
  suppliers,
  fresh,
  vendors,
} from "../src/game/data.ts";
const data = fresh({ name: "Staf", id: "SKN" });
const q = (x) =>
  typeof x === "string" ? "'" + x.replaceAll("'", "''") + "'" : x;
let sql = "";
function insert(table, columns, rows) {
  sql +=
    "insert into " +
    table +
    "(" +
    columns +
    ") values\n" +
    rows
      .map(
        (row) =>
          "(" +
          row.map((v) => (typeof v === "object" ? v.expr : q(v))).join(",") +
          ")",
      )
      .join(",\n") +
    " on conflict do nothing;\n";
}
const ref = (t, c, v) => ({
  expr: "(select id from " + t + " where " + c + "=" + q(v) + ")",
});
const deps = [
  "Procurement",
  "Finance",
  "HR",
  "IT",
  "Production",
  "Warehouse",
  "GA",
  "Management",
];
insert(
  "departments",
  "code,name",
  deps.map((c, i) => [
    c,
    [
      "Procurement",
      "Finance",
      "Human Resources",
      "IT Infrastructure",
      "Production",
      "Warehouse",
      "General Affairs",
      "Management",
    ][i],
  ]),
);
const employees = staff.concat(
  ["Maya", "Yusuf", "Tari", "Indra", "Dewi"].map((name, i) => ({
    ...staff[i],
    name,
    department: deps[7 - i],
    role: ["Direktur", "Admin", "Kurir", "Teknisi", "IT Support"][i],
  })),
);
insert(
  "employees",
  "employee_code,name,department_id,position,email,avatar_id,personality,communication_style,opening,online",
  employees.map((e, i) => [
    i,
    e.name,
    ref("departments", "code", e.department),
    e.role,
    "staff" + i + "@skn.example",
    i,
    e.personality,
    e.reply,
    e.message,
    e.online,
  ]),
);
const companies = suppliers.concat(
  ["PT Maju Jaya Teknologi", "CV Cahaya Teknik", "PT Prima Office Supply"].map(
    (name, i) => ({
      ...suppliers[[0, 6, 4][i]],
      name,
      contact: ["Arni", "Wawan", "Raka"][i],
    }),
  ),
);
insert(
  "suppliers",
  "supplier_code,company_name,category,location,email,phone,contact_person,personality,rating,quality_score,delivery_score,price_score,payment_terms,logo_id,opening,reply",
  companies.map((s, i) => [
    i,
    s.name,
    s.category,
    s.city,
    "sales@vendor" + i + ".example",
    "021-0000-" + (100 + i),
    s.contact,
    s.personality,
    s.rating,
    s.quality,
    s.delivery,
    s.price,
    s.terms,
    i,
    "Halo, saya " + s.contact + " dari " + s.name + ". Ada kebutuhan baru?",
    contacts[i + 9]?.reply ?? "Baik, kami cek dulu ya.",
  ]),
);
const extra = [
  "Meja kerja",
  "Router",
  "Sepatu safety",
  "Label gudang",
  "Sewa mobil",
  "Pulpen",
  "Kopi",
  "Tisu",
  "Lampu LED",
  "Kabel HDMI",
  "Papan tulis",
  "Proyektor",
  "Mouse",
  "Keyboard",
  "Buku agenda",
];
const items = data.requests.concat(
  extra.map((item, i) => ({
    ...data.requests[i],
    item,
    qty: 10,
    budget: 1000000,
    employee: 5,
    status: "Submitted",
  })),
);
const ids = [...vendors, 8, 0, 5, 9, 10, 3, 11, 3, 6, 0, 3, 0, 0, 0, 3];
insert(
  "products",
  "product_code,name,category,unit,reference_price",
  items.map((r, i) => [
    i,
    r.item,
    companies[ids[i]].category,
    "unit",
    Math.round(r.budget / r.qty),
  ]),
);
insert(
  "request_templates",
  "code,product_id,requester_id,qty,priority,status,budget,deadline,subject,body,vendor",
  items
    .slice(0, 20)
    .map((r, i) => [
      i,
      ref("products", "product_code", i),
      ref("employees", "employee_code", r.employee),
      r.qty,
      r.priority,
      r.status,
      r.budget,
      r.deadline,
      data.emails[i]?.subject ?? r.item,
      data.emails[i]?.body ?? "Pagi, mohon penawaran " + r.item + ".",
      ids[i],
    ]),
);
sql +=
  "insert into supplier_products(supplier_id,product_id,unit_price) select s.id,p.id,round(p.reference_price*(440-s.price_score)/400.0) from suppliers s cross join products p on conflict do nothing;\n";
writeFileSync(new URL("internal/server/catalog.sql", import.meta.url), sql);

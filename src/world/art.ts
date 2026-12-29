const ink = "#303546",
  cream = "#fff3d6",
  green = "#46756b",
  gold = "#ffc951",
  paper = "#fbffff",
  wood = "#d49962",
  steel = "#8296aa",
  red = "#d55d4e";
export function canvas(w = 128, h = 128) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function brush(c: HTMLCanvasElement) {
  const g = c.getContext("2d")!;
  function r(x: number, y: number, w: number, h: number, col: string) {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function oval(x: number, y: number, w: number, h: number, col: string) {
    for (let i = -h; i <= h; i++) {
      const l = Math.round(w * Math.sqrt(1 - (i * i) / (h * h)));
      r(x - l, y + i, l * 2, 1, col);
    }
  }
  return { g, r, oval };
}
export function asset(k: string, v = 0) {
  const c = canvas(),
    { g, r, oval } = brush(c);
  g.translate(64, 104);
  function block(
    a: number,
    b: number,
    z: number,
    w: number,
    d: number,
    h: number,
    col: string,
  ) {
    for (let i = -d; i < w; i++) {
      const y = Math.floor(Math.abs(i) / 2) - z - h,
        dy = Math.max(1, Math.ceil(Math.min(w - i, d + i, w, d)));
      const x = a - b + i,
        top = y + Math.floor((a + b) / 2);
      r(x, top, 1, dy + h + 1, ink);
      r(x, top, 1, dy + h, col);
      r(x, top + dy, 1, h, i < w - d ? "#231c3938" : "#24193568");
      r(x, top, 1, 1, "#ffffff55");
    }
  }
  const box = (w: number, d: number, z: number, h: number, color: string) =>
    block(-w / 2, -d / 2, z, w, d, h, color);
  const plant = (x: number, y: number, big = false) => {
    oval(x, y, 9, 4, ink);
    r(x - 7, y - 10, 14, 10, "#b1624c");
    r(x - 5, y - 10, 8, 10, "#f19864");
    r(x - 9, y - 11, 18, 4, cream);
    oval(x, y - 11, 8, 3, "#724436");
    for (let i = 0; i < 9; i++) {
      const dx = (((i * 7) % 9) - 4) * (big ? 4 : 2),
        h = (i % 4) * 4 + (big ? 23 : 9);
      for (let j = 0; j < h; j++)
        r(x + (dx * j) / h, y - 11 - j, 2, 1, "#315849");
      oval(
        x + dx,
        y - 11 - h,
        big ? 6 : 4,
        big ? 11 : 6,
        ["#36695a", "#66a156", "#92c95e"][i % 3],
      );
      r(x + dx, y - 14 - h, 2, 5, "#c8df76");
    }
  };
  const desk = (z = 18, w = 36, d = 26) => {
    for (const a of [-w / 2 + 2, w / 2 - 6])
      for (const b of [-d / 2 + 2, d / 2 - 6])
        block(a, b, 0, 4, 4, z, "#657077");
    block(-w / 2 + 2, -d / 2 + 3, 1, 11, d - 6, z - 1, cream);
    box(w, d, z, 4, wood);
    box(w, d, z + 4, 1, "#f6c38b");
  };
  const monitor = (x: number, y: number) => {
    r(x - 6, y - 1, 12, 2, ink);
    r(x - 2, y - 9, 4, 10, ink);
    for (let i = -12; i < 12; i++) {
      const j = y - 23 + Math.floor(i / 2);
      r(x + i, j, 1, 18, ink);
      if (i > -11 && i < 10) r(x + i, j + 2, 1, 13, v ? "#418ba0" : "#374966");
      if (i > -10 && i < 6)
        for (let l = 0; l < 3; l++)
          r(x + i, j + 4 + l * 3, 1, 1, ["#b5edda", "#68becd", gold][l]);
    }
    r(x + 9, y - 3, 5, 5, gold);
  };
  const mug = (x: number, y: number) => {
    r(x - 4, y - 7, 9, 7, red);
    r(x - 3, y - 6, 4, 6, cream);
    r(x + 4, y - 6, 3, 4, cream);
    r(x - 4, y - 8, 9, 2, paper);
    r(x - 3, y - 8, 7, 1, ink);
  };
  if (k.startsWith("tile")) {
    const color = [
      "#d2d4c6",
      "#aec3bc",
      "#f3ddbb",
      "#ce9a71",
      "#adb4b6",
      "#a3c578",
      "#afc9d6",
      "#dcb6ac",
    ][v];
    box(32, 32, 0, 0, color);
    for (let i = 0; i < 30; i++) {
      const x = ((i * 13) % 43) - 21,
        y = ((i * 5) % 11) - 5;
      r(x, y, 2, 1, i % 2 ? "#ffffff38" : "#443d4912");
    }
    if (v === 3) for (let i = -14; i < 16; i++) r(i, i / 2, 2, 1, "#80523555");
    return c;
  }
  if (k === "wall" || k === "window") {
    for (let i = 0; i < 32; i++) {
      const x = i - 16,
        y = Math.floor(i / 2) - 24;
      r(x, y - 76, 1, 80, "#688277");
      r(x, y - 73, 1, 70, "#ffeacb");
      r(x, y - 11, 1, 9, green);
      if (k === "window") {
        r(x, y - 66, 1, 46, ink);
        if (i > 1 && i < 30) {
          r(x, y - 64, 1, 41, "#aadbe8");
          r(x, y - 49, 1, 26, "#c9e8e6");
          const l = Math.floor(i / 8),
            h = [12, 21, 16, 25][l];
          r(x, y - 23 - h, 1, h, "#81aabb");
          if (i % 4 === 0)
            for (let j = 2; j < h; j += 4) r(x, y - 24 - j, 1, 2, cream);
          r(x, y - 64, 1, 6, "#f1c690");
          r(x, y - 35, 1, 2, paper);
          if (i % 13 < 3) r(x, y - 58, 1, 35, "#ffffff50");
        }
        r(x, y - 20, 1, 3, wood);
      }
    }
    return c;
  }
  oval(0, 2, 26, 10, "#29214433");
  if (k.startsWith("desk") || ["manager", "counter", "executive"].includes(k)) {
    desk(18, k === "manager" ? 44 : 36);
    block(-16, -12, 23, 32, 2, 11, k === "desk" ? green : steel);
    monitor(4, -28);
    if (k === "deskC") monitor(20, -22);
    block(-7, 5, 23, 14, 5, 2, ink);
    block(10, 6, 23, 4, 3, 2, paper);
    for (let i = -10; i < 2; i += 2) r(i - 2, -20 + i / 2, 1, 1, cream);
    block(-16, 3, 23, 7, 9, k === "deskA" ? 9 : 3, paper);
    if (k !== "deskB") mug(13, -15);
    if (k === "desk" || k === "deskD") {
      r(-20, -45, 2, 16, ink);
      r(-24, -47, 11, 6, green);
      r(-23, -41, 9, 2, gold);
      oval(21, -25, 5, 6, "#6ca55d");
      r(17, -24, 8, 5, cream);
    }
    if (k === "desk") {
      r(-11, -15, 17, 5, green);
      if (v) {
        r(-10, -14, 15, 3, gold);
        r(-8, -13, 11, 1, ink);
      }
      r(-9, -13, 13, 1, cream);
    }
  } else
    switch (k) {
      case "decor":
        if ([2, 9, 27].includes(v)) plant(0, 0, true);
        else if ([1, 8, 26].includes(v)) {
          g.scale(2.7, 2.7);
          mug(0, 0);
        } else if (v === 3) {
          box(32, 13, 0, 4, ink);
          for (let j = -12; j < 12; j += 4) block(j, -4, 4, 3, 8, 1, paper);
        } else {
          box(17, 15, 0, 7, wood);
          box(6, 6, 7, 14, steel);
          box(22, 15, 21, 16, v === 25 || v === 7 ? gold : green);
          r(-5, -32, 10, 4, paper);
        }
        break;
      case "palm":
      case "plant":
      case "cactus":
        plant(0, 2, k === "palm");
        break;
      case "table":
      case "cafe":
      case "low":
        desk(k === "low" ? 8 : 18, 32, 32);
        block(-8, -8, k === "low" ? 13 : 23, 12, 9, 2, paper);
        mug(9, k === "low" ? -9 : -19);
        break;
      case "chair":
      case "seat":
      case "sofa": {
        const w = k === "sofa" ? 34 : 17;
        box(6, 6, 0, 11, ink);
        box(w, 18, 10, 6, green);
        block(-w / 2, -10, 16, w, 5, 16, "#60958a");
        block(-w / 2, -10, 32, w, 5, 2, "#9ec6aa");
        break;
      }
      case "door":
        box(32, 9, 0, 69, green);
        for (const x of [-14, 0]) {
          const a = x + (v ? (x < 0 ? -8 : 8) : 0);
          block(a, 4, 0, 14, 2, 54, steel);
          block(a + 1, 6, 4, 12, 1, 47, "#94d3d7");
          block(a + 1, 7, 15, 12, 1, 4, cream);
          block(a + 6, 7, 18, 2, 1, 13, ink);
        }
        // Extend the canopy to the facade while keeping the walkway open.
        block(-17, -46, 57, 34, 49, 4, green);
        for (let b = -44; b < -5; b += 10)
          block(-15, b, 61, 30, 8, 1, "#94d3d7");
        block(-19, -4, 57, 38, 19, 4, gold);
        break;
      case "lift":
      case "exit":
        box(30, 10, 0, 66, ink);
        for (const a of [-13, 0])
          block(a + v * (a < 0 ? -8 : 8), -3, 0, 13, 9, 56, steel);
        r(-6, -63, 13, 6, ink);
        r(-3, -61, 7, 2, gold);
        r(9, -26, 4, 6, gold);
        break;
      case "glassV":
        g.scale(-1, 1);
        block(-16, -2, 0, 32, 4, 4, green);
        block(-16, -2, 4, 32, 3, 43, "#83c8d488");
        block(-16, -2, 47, 32, 4, 2, cream);
        block(-16, -2, 0, 2, 3, 48, green);
        break;
      case "glass":
        block(-16, -2, 0, 32, 4, 4, green);
        block(-16, -2, 4, 32, 3, 43, "#83c8d488");
        block(-16, -2, 47, 32, 4, 2, cream);
        block(-16, -2, 0, 2, 3, 48, green);
        break;
      case "books":
      case "shelf":
      case "files":
      case "locker":
        box(28, 15, 0, 46, k === "books" ? wood : steel);
        for (let i = 0; i < 3; i++) {
          block(-13, 7, i * 14 + 2, 26, 2, 12, k === "books" ? ink : cream);
          if (k === "books" || k === "shelf") {
            for (let j = 0; j < 6; j++)
              block(
                j * 4 - 12,
                9,
                i * 14 + 2,
                3,
                3,
                9 + (j % 3),
                [red, cream, green, gold, steel][(i + j) % 5],
              );
          } else block(-5, 9, i * 14 + 9, 9, 1, 2, ink);
        }
        break;
      case "screen":
      case "board":
      case "white":
        box(5, 5, 0, 26, ink);
        block(-16, -2, 21, 32, 4, 27, wood);
        block(-15, 2, 23, 30, 1, 23, k === "screen" ? ink : paper);
        for (let j = 0; j < 4; j++)
          block(
            j * 7 - 13,
            3,
            26 + (j % 2) * 5,
            5,
            1,
            9,
            [red, gold, green, steel][j],
          );
        break;
      case "rack":
      case "warehouse":
        box(30, 17, 0, 2, ink);
        for (const i of [-15, 13]) block(i, -8, 0, 2, 17, 51, steel);
        for (let h = 3; h <= 40; h += 18) {
          block(-14, -8, h, 28, 17, 2, gold);
          for (const x of [-12, 1]) {
            block(x, -6, h + 2, 11, 12, 11, wood);
            block(x + 4, -6, h + 13, 3, 12, 1, cream);
            block(x + 2, 6, h + 5, 5, 1, 3, paper);
          }
        }
        break;
      case "pallet":
      case "box":
        for (let i = 0; i < 5; i++) block(i * 6 - 15, -14, 1, 5, 28, 4, wood);
        if (k === "box") {
          box(24, 24, 5, 21, "#e6a567");
          box(5, 24, 26, 1, cream);
          block(-8, 12, 13, 11, 1, 7, paper);
          for (let i = 0; i < 5; i++) block(i * 2 - 8, 13, 14, 1, 1, 4, ink);
        }
        break;
      case "guard":
      case "stall":
        box(27, 24, 0, 20, wood);
        box(31, 27, 20, 3, cream);
        for (const a of [-13, 11])
          block(a, -10, 23, 3, 22, 24, k === "guard" ? steel : wood);
        for (let i = 0; i < 8; i++)
          block(
            i * 4 - 16,
            -16,
            47,
            4,
            32,
            6,
            i % 2 ? cream : k === "guard" ? green : red,
          );
        for (let j = -1; j <= 1; j++)
          oval(j * 8 - 5, -25 + j * 4, 4, 3, j ? gold : green);
        break;
      case "scan":
      case "sign":
      case "safety":
      case "poster":
      case "calendar":
      case "clock":
        box(16, 12, 0, 3, ink);
        box(4, 4, 2, 19, steel);
        box(19, 5, 21, 24, k === "scan" ? green : wood);
        block(-8, 3, 23, 16, 1, 19, k === "safety" ? gold : cream);
        for (let j = 0; j < 3; j++)
          block(-5, 4, 26 + j * 5, 11, 1, 2, j ? ink : red);
        if (k === "scan") {
          r(-11, -26, 14, 4, v ? gold : "#60edb1");
          r(-10, -36, 9, 6, green);
        }
        if (k === "clock") {
          oval(-4, -33, 9, 9, paper);
          r(-4, -39, 1, 6, ink);
          r(-4, -34, 5, 1, red);
        }
        break;
      case "fire":
        box(9, 9, 0, 20, red);
        box(10, 10, 8, 6, paper);
        box(5, 5, 20, 5, ink);
        break;
      case "ac":
      case "camera":
      case "projector":
      case "scanner":
      case "cash":
        box(16, 15, 0, 18, wood);
        box(k === "ac" ? 30 : 14, 14, 18, 10, cream);
        block(-5, 7, 21, 10, 2, 5, ink);
        r(-6, -24, 3, 2, "#78f7ab");
        if (k === "cash") monitor(0, -30);
        break;
      case "barrier":
      case "rail":
        for (const x of [-14, 12]) block(x, 0, 0, 2, 2, 22, ink);
        block(-14, 0, 20, 28, 2, 4, k === "rail" ? cream : red);
        break;
      case "tree":
        box(7, 7, 0, 30, wood);
        for (let i = 0; i < 5; i++)
          oval(
            ((i % 3) - 1) * 12,
            -36 - i * 5,
            15,
            18,
            ["#336052", "#58914b", "#81b95c", "#7bac48", "#a0ca5e"][i],
          );
        break;
      case "pond":
        box(32, 32, 0, 3, steel);
        box(29, 29, 3, 1, "#65b7cd");
        oval(-3, -7, 6, 3, green);
        oval(-4, -8, 2, 2, "#f6b9c7");
        break;
      case "bench":
        for (const a of [-14, 12]) block(a, -6, 0, 3, 14, 12, ink);
        for (let i = 0; i < 4; i++) block(-16, i * 4 - 8, 11, 32, 3, 2, wood);
        block(-16, -8, 15, 32, 3, 10, wood);
        break;
      case "car":
      case "carB":
      case "bike":
        for (const a of [-1, 1]) oval(a * 14 - 5, a * 7 - 4, 6, 8, ink);
        if (k === "bike") {
          box(25, 9, 9, 6, red);
          box(13, 9, 15, 3, ink);
          r(10, -25, 3, 17, ink);
          r(5, -25, 13, 3, ink);
        } else {
          box(46, 22, 6, 13, k === "car" ? red : cream);
          box(25, 20, 19, 11, "#456279");
          box(24, 20, 30, 3, k === "car" ? red : cream);
          block(23, 4, 10, 2, 6, 4, gold);
          block(23, -10, 10, 2, 6, 4, gold);
          block(23, -4, 8, 2, 8, 3, ink);
          block(-1, 10, 20, 2, 1, 10, ink);
          for (const a of [-1, 1]) {
            oval(a * 14 - 11, a * 7, 6, 7, ink);
            oval(a * 14 - 11, a * 7, 3, 4, steel);
            block(a * 6 - 2, 11, 14, 4, 1, 1, ink);
          }
        }
        break;
      case "machine":
      case "belt":
      case "server":
      case "dock":
        box(27, 24, 0, k === "belt" ? 15 : 41, steel);
        for (let j = 0; j < (k === "belt" ? 2 : 6); j++) {
          block(-11, 12, j * 6 + 3, 22, 2, 4, ink);
          block(-9, 14, j * 6 + 4, 3, 1, 2, k === "server" ? green : gold);
        }
        if (k === "machine") box(13, 13, 41, 8, gold);
        break;
      case "tray":
        box(21, 15, 0, 5, cream);
        oval(1, -7, 6, 3, wood);
        mug(-7, -5);
        break;
      case "stairs":
        for (let i = 0; i < 7; i++)
          block(-14, 10 - i * 4, 0, 28, 4, i * 4 + 4, steel);
        break;
      case "bin":
        box(12, 12, 0, 16, steel);
        box(14, 14, 16, 2, ink);
        break;
      case "lamp":
        box(10, 10, 0, 2, ink);
        box(2, 2, 2, 37, ink);
        box(16, 16, 39, 9, gold);
        break;
      case "folders":
        box(16, 12, 0, 5, paper);
        box(16, 12, 5, 1, gold);
        break;
      case "print":
      case "copier":
      case "coffee":
      case "water":
      case "oven":
      case "fridge":
      case "sink": {
        const h = k === "fridge" ? 52 : k === "copier" ? 36 : 23;
        box(24, 20, 0, h, cream);
        block(-10, 10, 6, 20, 1, 2, steel);
        block(5, 10, h - 8, 4, 1, 5, ink);
        if (k === "coffee" || k === "oven") {
          box(18, 16, h, 21, ink);
          block(-7, 8, h + 3, 13, 1, 12, steel);
          r(-9, -42, 4, 2, red);
          if (k === "coffee") mug(-9, -24);
        }
        if (k === "water") {
          box(14, 14, h, 18, "#6ab6d2");
          r(-8, -20, 3, 5, red);
        }
        if (k === "print" || k === "copier") {
          box(23, 16, h, 4, steel);
          block(-7, -2, h + 4, 13, 1, 10, paper);
        }
        if (k === "sink") {
          box(16, 12, h, 1, steel);
          r(3, -34, 3, 12, ink);
          r(-3, -34, 8, 3, ink);
        }
        break;
      }
    }
  return c;
}

export const poses = [
  "idle",
  "walk",
  "run",
  "sit",
  "sitting",
  "stand",
  "door",
  "typing",
  "talk",
  "drink",
  "eat",
  "read",
  "think",
  "cheer",
  "tired",
  "carry",
  "inspect",
];
export function actor(
  id: number,
  d: number,
  pose: string,
  t: number,
  look = 0,
) {
  const c = canvas(48, 64),
    { g, r, oval } = brush(c);
  g.translate(24, 60);
  const side = [1, 1, -1, -1, 1, 0, -1, 0][d],
    back = [0, 3, 7].includes(d);
  const hair = [
    "#32283c",
    "#543034",
    "#212433",
    "#ae6275",
    "#613933",
    "#343042",
    "#75462d",
    "#322438",
  ][id % 8];
  const skin = ["#ffcd96", "#e8a274", "#bb7955"][Math.min(2, (look >> 2) & 3)],
    shirt = [
      "#fcf5da",
      "#57aba1",
      "#e69b60",
      "#c394bf",
      "#81afd8",
      "#bfd69f",
      "#efa99a",
      "#8c98d4",
    ][look & 2 ? (id + 3) % 8 : id % 8];
  const walk = pose === "walk" || pose === "run",
    foot = walk ? [0, 2, 4, 2, 0, -2, -4, -2][t] : 0;
  const sit =
    pose === "sit"
      ? t
      : pose === "stand"
        ? 7 - t
        : pose === "typing" || pose === "sitting"
          ? 7
          : 0;
  const bob =
    (walk ? Math.floor(Math.abs(foot) / 2) : t > 3 ? 1 : 0) +
    (pose === "cheer" ? 4 : 0);
  oval(0, -1, 13, 4, "#23263845");
  for (const i of [-1, 1]) {
    const x = i * 5 + foot * i * (side || 0.5),
      y = -Math.max(0, foot * i);
    r(x - 4, -15 + sit, 8, 14 + y - sit, ink);
    r(x - 2, -14 + sit, 5, 10 + y - sit, steel);
    r(x - 5 + side * 2, y - 4, 10, 4, look & 512 ? wood : ink);
  }
  g.translate(0, sit - bob + (pose === "tired" ? 3 : 0));
  r(-10, -32, 20, 20, ink);
  r(-9, -31, 18, 17, shirt);
  r(-9, -17, 18, 3, "#00000030");
  if (look & 64) {
    r(-9, -29, 5, 14, ink);
    r(5, -29, 5, 14, ink);
  }
  if (look & 16)
    for (let x = -9; x < 8; x += 4)
      for (let y = -28; y < -16; y += 4) r(x, y, 2, 2, wood);
  if (look & 32) r(-10, -16, 20, 7, ink);
  for (const i of [-1, 1]) {
    const y =
      pose === "cheer"
        ? -39
        : ["drink", "eat", "think"].includes(pose) && i > 0
          ? -33
          : pose === "door" && i === (side || 1)
            ? -25 - Math.round(5 * Math.sin((t * Math.PI) / 7))
            : pose === "typing"
              ? -22 + (t % 3)
              : -19 + i * foot;
    r(i * 11 - 3, Math.min(-29, y), 6, Math.abs(y + 29) + 4, ink);
    r(i * 11 - 2, -29, 4, 8, shirt);
    r(i * 11 - 2, y, 4, 5, skin);
  }
  if (!back) {
    for (let j = 0; j < 6; j++)
      for (const i of [-1, 1]) r(i * (6 - j) + side * 2, j - 30, 2, 2, green);
    r(side * 2 - 2, -24, 6, 7, paper);
    r(side * 2 - 1, -22, 4, 3, red);
  }
  r(-13, -49, 26, 16, ink);
  r(-10, -51, 20, 21, ink);
  r(-12, -48, 24, 14, skin);
  r(-9, -39, 18, 8, skin);
  r(-13, -51, 26, 9, hair);
  r(-10, -54, 20, 6, hair);
  r(-7, -52, 9, 2, "#ffffff32");
  for (const i of [-1, 1]) {
    r(i * 12 - 2, -48, 4, id % 2 ? 22 : 11, hair);
    r(i * 10 - 1, -44, 3, 5, hair);
  }
  if (look & 128) r(-13, -52, 26, 7, wood);
  if (look & 1024) oval(-10, -51, 6, 5, hair);
  if (look & 2048) r(6, -37, 2, 2, "#6b463b");
  if (look & 256) r(-8, -19, 5, 5, gold);
  if (back) r(-12, -47, 24, 14, hair);
  else {
    g.translate(side * 3, 0);
    for (const i of [-1, 1]) {
      r(i * 5 - 1, -40, 3, t === 7 && !walk ? 1 : 4, ink);
      r(i * 5 - 2, -35, 4, 2, "#e68e70");
      if (look & 1) {
        r(i * 5 - 4, -41, 9, 1, ink);
        r(i * 5 - 4, -36, 9, 1, ink);
        r(i * 9, -41, 1, 6, ink);
      }
    }
    r(-2, -34, 4, pose === "talk" && t % 2 ? 3 : 1, "#984e42");
  }
  if (pose === "drink") r(5, -35, 8, 8, red);
  if (pose === "eat") oval(6, -34, 5, 3, gold);
  if (["read", "inspect", "carry"].includes(pose)) {
    r(-9, -25, 18, 11, paper);
    r(-6, -22, 12, 2, steel);
  }
  return c;
}

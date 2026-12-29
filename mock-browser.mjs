import { createServer } from "vite";
process.env.VITE_DATA_MODE = "mock";
process.env.PO_TEST_URL = "http://localhost:5190";
const server = await createServer({
  server: { port: 5190, strictPort: true, hmr:false },
  cacheDir: "node_modules/.vite-mock",
});
try {
  await server.listen();
  for (const flow of ["smoke", "checks", "workday"])
    await import("./" + flow + ".mjs");
} finally {
  await server.close();
}

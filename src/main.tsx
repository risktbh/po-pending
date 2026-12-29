import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/pixelify-sans/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "./style.css";
import "./portfolio.css";
const path = location.pathname.replace(/\/+$/, "") || "/";
const root = createRoot(document.getElementById("root")!);
function Recovery() {
  return (
    <main className="rescue">
      <h1>PO PENDING</h1>
      <p>Gagal membuka aplikasi. Periksa koneksi lalu coba lagi.</p>
      <button onClick={() => location.reload()}>Retry</button>{" "}
      <a href="/play">Main menu</a> · <a href="/demo">Offline demo</a>
    </main>
  );
}
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Recovery /> : this.props.children;
  }
}
async function boot() {
  const { default: Page } =
    path === "/play"
      ? await import("./play")
      : path === "/demo"
        ? await import("./Demo")
        : await import("./Portfolio");
  root.render(
    <StrictMode>
      <Boundary>
        <Page />
      </Boundary>
    </StrictMode>,
  );
}
void boot().catch(() => root.render(<Recovery />));
const status = document.createElement("aside");
status.className = "connection";
status.role = "status";
document.body.append(status);
function network() {
  if (path === "/demo") {
    status.hidden = true;
    return;
  }
  status.hidden = navigator.onLine;
  status.textContent =
    "Offline · Keep this tab open to preserve pending inputs. ";
  const link = document.createElement("a");
  link.href = "/demo";
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Try isolated demo";
  status.append(link);
}
window.addEventListener("online", network);
window.addEventListener("offline", network);
network();
if (
  import.meta.env.PROD &&
  import.meta.env.VITE_ENABLE_PWA !== "false" &&
  "serviceWorker" in navigator
) {
  void navigator.serviceWorker
    .register("/sw.js")
    .then((reg) => {
      let prompted = false;
      function offer() {
        if (prompted) return;
        if (!navigator.serviceWorker.controller || !reg.waiting) return;
        prompted = true;
        const b = document.createElement("button");
        b.className = "connection";
        b.textContent = "Versi baru tersedia. Simpan permainan dan muat ulang?";
        b.onclick = () => {
          if (confirm("Sudah menyimpan? Muat ulang versi baru?")) {
            navigator.serviceWorker.addEventListener(
              "controllerchange",
              () => location.reload(),
              { once: true },
            );
            reg.waiting?.postMessage("activate");
          }
        };
        document.body.append(b);
      }
      offer();
      reg.addEventListener("updatefound", () =>
        reg.installing?.addEventListener("statechange", offer),
      );
    })
    .catch(() => console.warn("Offline cache unavailable"));
}

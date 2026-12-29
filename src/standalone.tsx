import { createRoot } from "react-dom/client";
import "@fontsource/pixelify-sans/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "./style.css";
import "./portfolio.css";
import Demo from "./Demo";

createRoot(document.getElementById("root")!).render(<Demo />);

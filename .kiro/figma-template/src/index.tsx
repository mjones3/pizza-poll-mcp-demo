import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ExamplesLanding } from "./screens/ExamplesLanding";

createRoot(document.getElementById("app") as HTMLElement).render(
  <StrictMode>
    <ExamplesLanding />
  </StrictMode>,
);

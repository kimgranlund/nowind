// The design studio's canvas: a page of its own inside an iframe, so a surface meets a real viewport (its md: and lg:
// classes answer to the canvas width) and its own colour scheme. The studio calls draw() and audit() on this window.
import { loadCatalog, Surface } from "../../shared/a2ui.js";

const root = document.querySelector("[data-root]");
const lib = await loadCatalog();

window.draw = (messages, { onAction = () => {}, onError = () => {} } = {}) => {
  root.innerHTML = "";
  const target = document.createElement("div");
  root.append(target);
  const surface = new Surface(target, lib, { onAction, onError });
  for (const m of messages) surface.apply(m);
};

window.audit = () => [["type", "nowindRunTypeAudit", "Type"], ["geometry", "nowindRunGeometryAudit", "Geometry"], ["layout", "nowindRunLayoutAudit", "Layout"]]
  .filter(([, fn]) => typeof window[fn] === "function")
  .map(([id, fn, kind]) => { try { return { id, kind, findings: window[fn]() || [] }; } catch (e) { return { id, kind, findings: [{ rule: "error", detail: `stopped: ${e.message}` }] }; } });

window.setLook = ({ scheme, tier }) => {
  document.documentElement.style.colorScheme = scheme || "";
  root.classList.remove("tier-product", "tier-content", "tier-brand");
  root.classList.add(`tier-${tier || "product"}`);
};

// On the studio's board a wheel over this page pans or zooms the board, as it does over the rest of the canvas.
addEventListener("wheel", (e) => {
  if (parent === window) return;
  e.preventDefault();
  parent.postMessage({ type: "nowind:canvas-wheel", dx: e.deltaX, dy: e.deltaY, ctrl: e.ctrlKey || e.metaKey, x: e.clientX, y: e.clientY }, location.origin);
}, { passive: false });

window.canvasReady = true;
parent.postMessage({ type: "nowind:canvas-ready" }, location.origin);

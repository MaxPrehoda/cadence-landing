// Runs first in every demo window. The windows are the real app on sample
// data, inside an <iframe> on the homepage, so this keeps them polite:
// nothing takes the keyboard until the visitor touches the demo, the page is
// told once when they do, and ?view= opens the panel on that view.
(() => {
  let engaged = false;
  const realFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (...a) { if (engaged || window.parent === window) return realFocus.apply(this, a); };
  const touch = () => {
    if (engaged) return;
    engaged = true;
    try { window.parent.postMessage({ type: "cadence-demo", event: "engaged" }, location.origin); } catch {}
  };
  addEventListener("pointerdown", touch, true);
  addEventListener("keydown", touch, true);

  // Claude's pane shows its chat; Codex and the tests stay terminals.
  if (/terminal/.test(location.pathname)) try { localStorage.setItem("cadence.terminal.chats.v1", '["p1"]'); } catch {}

  // Windows that are see-through on a Mac are see-through here too.
  if (/agents-popover/.test(location.pathname)) {
    const s = document.createElement("style");
    s.textContent = ":root { color-scheme: normal !important; } html, body { background: transparent !important; }";
    document.documentElement.appendChild(s);
  }

  const view = new URLSearchParams(location.search).get("view");
  if (view) {
    const started = Date.now();
    const t = setInterval(() => {
      if (window.__emit && document.querySelector("[role=tab]")) {
        clearInterval(t);
        window.__emit("panel-navigate", { view, agent_id: null });
      } else if (Date.now() - started > 8000) clearInterval(t);
    }, 60);
  }
})();

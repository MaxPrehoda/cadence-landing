// The app's side of the demo window. The app's own stand-in for it
// (src/lib/dev/mockTauri.ts) knows every screen and is far too much for a web
// page, so the build puts this in its place: it hands the chat pane its
// conversation and answers nothing else.
import { createMockChat } from "cadence-app/src/lib/dev/mockChatLog.ts";

const sessions = [{ id: "p1", status: "WaitingApproval", message_count: 0, last_activity: Date.now() }];
const chat = createMockChat(() => {}, sessions, {
  p1: [
    "> Let customers save an address, then run the migration.",
    "I'll read how orders store an address first.",
    '[tool_use:Read] {"file_path":"src/orders/schema.ts"}',
    "[tool_result] export const orders = table('orders', {",
    '[tool_use:Edit] {"file_path":"src/orders/schema.ts","old_string":"address: text(\'address\'),","new_string":"addressId: text(\'address_id\'),"}',
    "[tool_result] The file has been updated.",
    "Orders now point to a **saved address** and keep a note for the baker. The table needs two new columns, so I'd like to run the migration.",
  ],
}, "__demoChat");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DONE = "Done. Customers can save an address, pick it at checkout and leave a note for the baker.\n\n- 2 migrations ran on the dev database\n- Old orders keep the address they were sent to\n\nWant me to add saved addresses to the account page next?";

/** The migration was allowed: it runs, and Claude writes what came of it. */
window.__demoAnswered = async () => {
  const log = window.__demoChat;
  sessions[0].status = "Running";
  log.push("p1", { kind: "tool_use", text: "Bash", tool_name: "Bash", tool_input: { command: "pnpm db:migrate --env dev" }, tool_use_id: "migrate" });
  await wait(1100);
  log.push("p1", { kind: "tool_result", text: "Applied 2 migrations (0007_saved_addresses, 0008_index)", tool_use_id: "migrate" });
  await wait(500);
  sessions[0].status = "Streaming";
  for (const word of DONE.match(/\S+\s*/g)) {
    log.delta("p1", word);
    await wait(55);
  }
  log.push("p1", { kind: "text", text: DONE });
  sessions[0].status = "Idle";
};

let next = 1;
window.__CADENCE_MOCK__ = true;
window.__TAURI_INTERNALS__ = {
  async invoke(cmd, args) {
    if (cmd === "pane_chat_snapshot") return chat.invoke("chat_snapshot", { ...args, id: args.pane });
    if (cmd === "chat_commands") return { commands: [], terminal_only: [] };
    if (cmd === "get_settings") return { onboarding_done: true, usage_notice_seen: true, usage_analytics: false };
    if (cmd === "plugin:event|listen") return next++;
    return null;
  },
  transformCallback: () => next++,
  metadata: { currentWindow: { label: "demo" }, currentWebview: { label: "demo" } },
  plugins: {},
  convertFileSrc: (p) => p,
};
window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };

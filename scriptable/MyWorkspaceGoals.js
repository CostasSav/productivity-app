// My Workspace — Goals widget. Standalone Scriptable script. No imports or build needed.
// Read-only: shows active goals, most neglected first. Credentials belong only in Keychain;
// it uses the same read token as the Tasks and Habits widgets (run MyWorkspaceSetup first).
// Optional: your verified public frontend URL. Never put credentials here.
// Leave empty to retain Scriptable's configured tap behavior.
const WEBSITE_URL = "";
const ENDPOINT = "https://productivity-server-production-3494.up.railway.app/api/widgets/goals";
const TOKEN_KEY = "myworkspace.widget.read.v1";
const ITEM_LIMIT = 5;

async function fetchSnapshot(token) {
  const request = new Request(ENDPOINT);
  request.method = "GET";
  request.headers = { Authorization: "Bearer " + token, Accept: "application/json", "Cache-Control": "no-store" };
  request.timeoutInterval = 12;
  request.allowInsecureRequest = false;
  request.onRedirect = () => null;
  let body;
  try { body = await request.loadString(); }
  catch (_) { return { error: statusMessage(request.response && request.response.statusCode) }; }
  const status = request.response && request.response.statusCode;
  if (status !== 200) return { error: statusMessage(status) };
  try {
    if (typeof body !== "string" || body.length > 50000) throw new Error();
    const data = JSON.parse(body);
    if (!validSnapshot(data)) throw new Error();
    return { data };
  } catch (_) { return { error: "Unexpected response. Check the API version." }; }
}

function statusMessage(status) {
  if (status === 401) return "Credential rejected or expired. Run MyWorkspaceSetup.";
  if (status === 403) return "Access denied. Check widget configuration.";
  if (status === 429) return "Refresh limit reached. Try again later.";
  if (status >= 300 && status < 400) return "Redirect blocked. Check the API address.";
  if (status === 404) return "Goals widget API not found. Update the server.";
  if (status >= 500) return "Service unavailable. Try again later.";
  return "Cannot connect. Check your connection and try again.";
}

function validSnapshot(data) {
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const string = value => typeof value === "string";
  const id = value => Number.isSafeInteger(value) && value > 0;
  const date = value => string(value) && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!data || data.schemaVersion !== 1 || !date(data.date) || !string(data.timeZone) ||
      !string(data.generatedAt) || !Number.isFinite(Date.parse(data.generatedAt)) ||
      !count(data.total) || !count(data.needAttention) || data.needAttention > data.total ||
      typeof data.reviewDue !== "boolean" || typeof data.truncated !== "boolean" || !Array.isArray(data.items) ||
      data.items.length !== Math.min(data.total, ITEM_LIMIT) || data.truncated !== (data.total > ITEM_LIMIT)) return false;
  return data.items.every(g => g && id(g.id) && string(g.title) && string(g.icon) && string(g.color) &&
    ["ok", "quiet", "neglected"].includes(g.attention) && count(g.daysQuiet) && count(g.recent) &&
    (g.lastActivityDay === null || date(g.lastActivityDay)) && (g.nextMilestone === null || string(g.nextMilestone)) &&
    g.milestones && count(g.milestones.done) && count(g.milestones.total) && g.milestones.done <= g.milestones.total);
}

const INK = new Color("#F1F5F9");
const MUTED = new Color("#B7C9C7");
const ACCENT = new Color("#2DD4BF");
const AMBER = new Color("#FBBF24");
const RED = new Color("#F87171");

function label(parent, value, size, color, bold) {
  const item = parent.addText(value);
  item.font = bold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  item.textColor = color;
  item.lineLimit = 1;
  item.minimumScaleFactor = 1;
  return item;
}

const clean = value => value.replace(/[\r\n\t]/g, " ").slice(0, 100);

// Status always in words next to its colour, never colour alone.
function statusText(goal, today) {
  if (goal.attention === "neglected") return { text: "⚠ Neglected " + goal.daysQuiet + "d", color: RED };
  if (goal.attention === "quiet") return { text: "◷ Quiet " + goal.daysQuiet + "d", color: AMBER };
  if (!goal.lastActivityDay) return { text: "No activity yet", color: MUTED };
  const days = Math.round((Date.parse(today) - Date.parse(goal.lastActivityDay)) / 86400000);
  return { text: days <= 0 ? "Active today" : days === 1 ? "Active yesterday" : "Active " + days + "d ago", color: MUTED };
}

function goalIcon(row, goal) {
  // Emoji are rendered as text; anything else falls back to a dot.
  const icon = goal.icon.trim();
  label(row, icon && /[^\x00-\x7F]/.test(icon) ? Array.from(icon).slice(0, 6).join("") : "•", 12, ACCENT, false);
  row.addSpacer(6);
}

function render(result, family) {
  const small = family === "small";
  const large = family === "large";
  const widget = new ListWidget();
  const gradient = new LinearGradient();
  gradient.colors = [new Color("#172625"), new Color("#101819")];
  gradient.locations = [0, 1];
  widget.backgroundGradient = gradient;
  widget.setPadding(12, 14, 12, 14);
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);
  // Only a fixed HTTPS homepage/origin is supported; no deep links or secrets.
  if (/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?\/?$/i.test(WEBSITE_URL)) {
    widget.url = WEBSITE_URL;
  }
  const header = widget.addStack();
  header.centerAlignContent();
  label(header, "Goals", 15, INK, true);
  if (result.error) {
    widget.addSpacer();
    const message = label(widget, result.error, 12, MUTED, false);
    message.lineLimit = small ? 4 : 3;
    widget.addSpacer();
    label(widget, "My Workspace", 10, ACCENT, true);
    return widget;
  }
  const data = result.data;
  if (data.reviewDue && !small) {
    header.addSpacer();
    label(header, "Weekly review due", 10, ACCENT, true);
  }
  widget.addSpacer(small ? 8 : 6);

  if (!data.total) {
    const empty = label(widget, "No active goals. Set one in My Workspace.", 13, MUTED, false);
    empty.lineLimit = 3;
  } else if (small) {
    const attention = data.needAttention;
    const neglected = data.items.some(g => g.attention === "neglected");
    const headline = label(widget, attention ? attention + (attention === 1 ? " needs" : " need") + " attention" : "All moving ✓",
      15, attention ? (neglected ? RED : AMBER) : ACCENT, true);
    headline.lineLimit = 2;
    widget.addSpacer(4);
    label(widget, data.total + (data.total === 1 ? " active goal" : " active goals"), 12, MUTED, false);
    if (data.reviewDue) {
      widget.addSpacer(4);
      const due = label(widget, "Weekly review due", 11, ACCENT, true);
      due.lineLimit = 2;
    }
  } else {
    const visible = data.items.slice(0, large ? 5 : 3);
    visible.forEach((goal, index) => {
      if (index) widget.addSpacer(large ? 10 : 4);
      const row = widget.addStack();
      row.centerAlignContent();
      goalIcon(row, goal);
      label(row, clean(goal.title) || "Untitled goal", 12, INK, false);
      row.addSpacer();
      const status = statusText(goal, data.date);
      label(row, status.text, 10, status.color, true);
      if (large && goal.nextMilestone) {
        widget.addSpacer(2);
        const next = widget.addStack();
        next.addSpacer(20);
        label(next, "Next: " + clean(goal.nextMilestone), 10, MUTED, false);
      }
    });
  }
  widget.addSpacer();
  const footer = widget.addStack();
  const shown = small ? data.total : Math.min(data.items.length, large ? 5 : 3);
  const extra = data.total - shown;
  if (extra > 0) {
    label(footer, "+" + extra + " more", 10, MUTED, false);
    footer.addSpacer();
  }
  // Native relative date keeps indicating the age even if iOS delays a refresh.
  label(footer, "Updated ", 9, MUTED, false);
  const updated = footer.addDate(new Date(data.generatedAt));
  updated.applyRelativeStyle();
  updated.font = Font.systemFont(9);
  updated.textColor = MUTED;
  updated.lineLimit = 1;
  updated.minimumScaleFactor = 0.85;
  return widget;
}

async function main() {
  let result;
  try {
    if (!Keychain.contains(TOKEN_KEY)) result = { error: "Run MyWorkspaceSetup in Scriptable to connect." };
    else {
      const token = Keychain.get(TOKEN_KEY);
      result = /^[A-Za-z0-9_-]{43}$/.test(token) ? await fetchSnapshot(token) :
        { error: "Saved credential is invalid. Run MyWorkspaceSetup." };
    }
  } catch (_) { result = { error: "Secure storage unavailable. Open Scriptable and try again." }; }
  const family = config.widgetFamily || "medium";
  const widget = render(result, family);
  Script.setWidget(widget);
  if (config.runsInApp) {
    if (family === "small") await widget.presentSmall();
    else if (family === "large") await widget.presentLarge();
    else await widget.presentMedium();
  }
}
await main();
Script.complete();

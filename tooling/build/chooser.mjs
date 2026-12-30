// Page kinds shared by the agent file generator and the component checks.
export const PAGE_KINDS = {
  form: { groups: ["Forms", "Actions", "Account"], what: "Ask for input and act on it: fields, choices, buttons, sign-in and settings." },
  navigation: { groups: ["Navigation", "Overlays", "Disclosure"], what: "Move between places and reveal more: menus, tabs, dialogs, drawers." },
  status: { groups: ["Status", "Feedback"], what: "Tell people what happened or is happening: alerts, toasts, progress, empty states." },
  report: { groups: ["Data display", "Data", "Media"], what: "Show data and records: tables, charts, stats, lists, media." },
  layout: { groups: ["Layout", "Content", "Marketing", "Application"], what: "Lay out a page and its sections: rows, columns, cards, heroes, app shells." },
  agent: { groups: ["Agent"], what: "Work with an AI agent: messages, composers, tool calls, sources, approvals." },
  glance: { groups: ["Everyday", "Shopping and travel", "Deciding"], what: "Glanceable cards in three sizes: weather, clocks, metrics." },
};
export const kindOf = (group) => Object.keys(PAGE_KINDS).find((k) => PAGE_KINDS[k].groups.includes(group)) || "layout";

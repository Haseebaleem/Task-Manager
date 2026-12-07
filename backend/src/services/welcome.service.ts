import { buildBoard } from "./board-builder.js";

/** Every new account starts with this board: a short tour of the app written as cards. */
export function createWelcomeBoard(userId: string) {
  return buildBoard({
    name: "Getting started",
    description: "A few cards that show how boards work. Move them, edit them, then delete the board when you are done.",
    color: "violet",
    key: "GS",
    ago: 0,
    columns: [{ name: "To do" }, { name: "In progress", wipLimit: 3 }, { name: "Done", isDone: true }],
    labels: [["Tip", "violet"], ["Try it", "sky"], ["Bug", "red"]],
    users: [userId],
    people: [[0, "OWNER"]],
    cards: [
      { col: 0, by: 0, ago: 0.004, title: "Drag me to In progress", labels: ["Try it"], desc: "Drag a card by its body. On a phone, press and hold for a moment first." },
      { col: 0, by: 0, ago: 0.003, title: "Open a card to see its details", labels: ["Tip"], desc: "Click a card to edit the title and description, set a priority and due date, assign people, add labels, tick off a checklist and comment.", checklist: [["Set a due date", false], ["Pick a priority", false], ["Add a label", false]] },
      { col: 0, by: 0, ago: 0.002, title: "Invite a teammate", labels: ["Try it"], priority: "MEDIUM", desc: "Board settings → Members. Editors change cards; viewers can look and comment. Everyone sees moves live, without reloading." },
      { col: 1, by: 0, ago: 0.001, title: "Move this card back to To do", labels: ["Try it"], desc: "Moving a card to an earlier column asks for a reason. The reason is saved in the card's activity and the people on the card are told." },
      { col: 2, by: 0, ago: 0.0005, doneAgo: 0.0005, title: "Create your account", labels: ["Tip"], desc: "Cards in the Done column count as completed on your dashboard." },
    ],
  });
}

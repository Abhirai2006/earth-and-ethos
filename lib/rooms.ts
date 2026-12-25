// The page is a house. Each section is a room on the floor plan.
export type Room = { id: string; room: string; label: string; x: number; y: number; w: number; h: number };

// Positions are traced from the architect's 3D model (a section cut 1.2 m above the floor),
// at 19.73 px per metre: the house is 18.25 x 18.2 m, plus the entrance vestibule and porch.
export const rooms: Room[] = [
  { id: "top", room: "Entrance", label: "Home", x: 139.4, y: 379.5, w: 120.3, h: 72.5 },
  { id: "foyer", room: "Foyer", label: "About the studio", x: 139.4, y: 318.9, w: 120.3, h: 60.6 },
  { id: "founder", room: "Study", label: "The founder", x: 20, y: 259.9, w: 119.4, h: 119.6 },
  { id: "built", room: "Gallery", label: "Completed works", x: 20, y: 139.6, w: 93.7, h: 120.3 },
  { id: "drawing-board", room: "Drawing board", label: "Ongoing works", x: 20, y: 20, w: 119.4, h: 91.2 },
  { id: "details", room: "Design library", label: "Details", x: 139.4, y: 20, w: 120.3, h: 90.8 },
  { id: "guestbook", room: "Guest lounge", label: "Kind words", x: 286, y: 139.6, w: 94, h: 120.3 },
  { id: "desk", room: "Front desk", label: "Contact", x: 259.7, y: 259.9, w: 120.3, h: 119.6 },
];

// Everything the menu lists, in page order. The process is a stop on the walk but not a room of
// the house, so it has no place on the plan. Position here = the number shown on the section's tag.
export type Stop = Pick<Room, "id" | "room" | "label">;
const afterStudy = rooms.findIndex((r) => r.id === "founder") + 1;
export const stops: Stop[] = [
  ...rooms.slice(0, afterStudy),
  { id: "process", room: "Our process", label: "How we work" },
  ...rooms.slice(afterStudy),
];

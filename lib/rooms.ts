// The page is a house. Each section is a room on the floor plan.
export type Room = { id: string; room: string; label: string; x: number; y: number; w: number; h: number };

// Positions follow the architect's ground floor plan (22.8 x 24 m, drawn at 0.35 px per plan pixel).
export const rooms: Room[] = [
  { id: "top", room: "Entrance", label: "Home", x: 123, y: 359, w: 151, h: 39 },
  { id: "foyer", room: "Foyer", label: "About the studio", x: 128, y: 300, w: 143, h: 59 },
  { id: "founder", room: "Study", label: "The founder", x: 20, y: 248, w: 108, h: 111 },
  { id: "built", room: "Gallery", label: "Completed works", x: 20, y: 125, w: 108, h: 123 },
  { id: "drawing-board", room: "Drawing board", label: "Ongoing works", x: 20, y: 20, w: 108, h: 105 },
  { id: "details", room: "Design library", label: "Details", x: 128, y: 20, w: 143, h: 105 },
  { id: "guestbook", room: "Guest lounge", label: "Kind words", x: 271, y: 125, w: 109, h: 123 },
  { id: "desk", room: "Front desk", label: "Contact", x: 271, y: 248, w: 109, h: 111 },
];

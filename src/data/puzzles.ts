export type PieceRarity = "normal" | "rare" | "precious" | "unknown";

export interface PuzzlePiece {
  id: string;
  setId: string;
  index: number;
  name: string;
  rarity: PieceRarity;
}

export interface PuzzleSet {
  id: string;
  name: string;
  totalPieces: number;
  gradient: string;
  accentColor: string;
  pieces: PuzzlePiece[];
}

function createPieces(
  setId: string,
  setName: string,
  total: number,
  rarities: Record<number, PieceRarity>
): PuzzlePiece[] {
  return Array.from({ length: total }, (_, idx) => {
    const index = idx + 1;
    return {
      id: `${setId}-${index}`,
      setId,
      index,
      name: `${setName} ${index}`,
      rarity: rarities[index] ?? "unknown",
    };
  });
}

export const PUZZLE_SETS: PuzzleSet[] = [
  {
    id: "phuong-thanh",
    name: "Phượng Thành",
    totalPieces: 10,
    gradient: "from-amber-500/20 via-rose-500/10 to-slate-900",
    accentColor: "text-amber-300",
    pieces: createPieces("phuong-thanh", "Phượng Thành", 10, {
      1: "normal",
      2: "normal",
      3: "normal",
      4: "normal",
      5: "normal",
      6: "normal",
      7: "rare",
      8: "rare",
      9: "rare",
      10: "precious",
    }),
  },
  {
    id: "tuyet-lac-thon",
    name: "Tuyết Lạc Thôn",
    totalPieces: 10,
    gradient: "from-sky-500/20 via-indigo-500/10 to-slate-900",
    accentColor: "text-sky-300",
    pieces: createPieces("tuyet-lac-thon", "Tuyết Lạc Thôn", 10, {
      1: "normal",
      2: "normal",
      3: "normal",
      4: "normal",
      5: "normal",
      6: "normal",
      7: "rare",
      8: "rare",
      9: "rare",
      10: "precious",
    }),
  },
  {
    id: "hoi-phong-nguyen",
    name: "Hồi Phong Nguyên",
    totalPieces: 10,
    gradient: "from-orange-500/20 via-amber-500/10 to-slate-900",
    accentColor: "text-orange-300",
    pieces: createPieces("hoi-phong-nguyen", "Hồi Phong Nguyên", 10, {
      1: "normal",
      2: "normal",
      3: "normal",
      4: "normal",
      5: "normal",
      6: "normal",
      7: "rare",
      8: "rare",
      9: "rare",
      10: "precious",
    }),
  },
  {
    id: "van-van-tri",
    name: "Vãn Vân Trì",
    totalPieces: 10,
    gradient: "from-cyan-500/20 via-blue-500/10 to-slate-900",
    accentColor: "text-cyan-300",
    pieces: createPieces("van-van-tri", "Vãn Vân Trì", 10, {
      1: "normal",
      2: "normal",
      3: "normal",
      4: "normal",
      5: "normal",
      6: "normal",
      7: "rare",
      8: "rare",
      9: "rare",
      10: "precious",
    }),
  },
  {
    id: "thien-suong-linh",
    name: "Thiên Sương Lĩnh",
    totalPieces: 10,
    gradient: "from-indigo-500/20 via-slate-500/10 to-slate-900",
    accentColor: "text-indigo-300",
    pieces: createPieces("thien-suong-linh", "Thiên Sương Lĩnh", 10, {
      1: "normal",
      2: "normal",
      3: "normal",
      4: "normal",
      5: "normal",
      6: "normal",
      7: "rare",
      8: "rare",
      9: "rare",
      10: "precious",
    }),
  },
  {
    id: "con-lon-dem-tuyet",
    name: "Côn Lôn Đêm Tuyết",
    totalPieces: 30,
    gradient: "from-emerald-500/20 via-teal-500/10 to-slate-900",
    accentColor: "text-emerald-300",
    pieces: createPieces("con-lon-dem-tuyet", "Côn Lôn Đêm Tuyết", 30, {
      1: "normal",
      2: "normal",
      3: "normal",
      4: "normal",
      5: "normal",
      6: "normal",
      7: "normal",
      8: "normal",
      9: "normal",
      10: "normal",
      11: "normal",
      12: "normal",
      13: "normal",
      14: "normal",
      15: "normal",
      16: "normal",
      17: "normal",
      18: "normal",
      19: "rare",
      20: "rare",
      21: "rare",
      22: "rare",
      23: "rare",
      24: "rare",
      25: "rare",
      26: "rare",
      27: "rare",
      28: "precious",
      29: "precious",
      30: "precious",
    }),
  },
];

export const ALL_PIECES: PuzzlePiece[] = PUZZLE_SETS.flatMap((s) => s.pieces);

export const PIECE_MAP: Record<string, PuzzlePiece> = Object.fromEntries(
  ALL_PIECES.map((p) => [p.id, p])
);

export const SET_MAP: Record<string, PuzzleSet> = Object.fromEntries(
  PUZZLE_SETS.map((s) => [s.id, s])
);

export const RARITY_META: Record<
  PieceRarity,
  { label: string; badgeClass: string; borderClass: string }
> = {
  normal: {
    label: "Thường",
    badgeClass: "bg-slate-700/80 text-slate-200 border-slate-500/40",
    borderClass: "border-slate-700/80",
  },
  rare: {
    label: "Hiếm",
    badgeClass: "bg-sky-500/20 text-sky-200 border-sky-400/40",
    borderClass: "border-sky-500/40",
  },
  precious: {
    label: "Quý",
    badgeClass: "bg-amber-500/20 text-amber-200 border-amber-400/50",
    borderClass: "border-amber-400/60",
  },
  unknown: {
    label: "Chưa rõ",
    badgeClass: "bg-zinc-800/80 text-zinc-400 border-zinc-600/40",
    borderClass: "border-zinc-700/70",
  },
};

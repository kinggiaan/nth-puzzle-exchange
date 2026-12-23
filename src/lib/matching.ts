import { ALL_PIECES, PIECE_MAP, PUZZLE_SETS } from "@/data/puzzles";
import type { InventoryRow, PlayerProfile, TradeMatch } from "./types";

/**
 * Tạo map piece_id -> quantity cho 1 user
 */
export function buildInventoryMap(rows: InventoryRow[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const r of rows) {
    map[r.piece_id] = r.quantity;
  }
  return map;
}

/**
 * Tìm tất cả đối tác có thể trao đổi với người chơi hiện tại.
 * Ưu tiên kèo 2 chiều (bạn cần họ dư + họ cần bạn dư) lên đầu.
 */
export function computeTradeMatches(
  currentUserId: string,
  myInventory: Record<string, number>,
  profiles: PlayerProfile[],
  allInventoryRows: InventoryRow[]
): TradeMatch[] {
  const byUser = new Map<string, { inv: Record<string, number>; lastUpdated: string }>();

  for (const row of allInventoryRows) {
    if (row.user_id === currentUserId) continue;
    let entry = byUser.get(row.user_id);
    if (!entry) {
      entry = { inv: {}, lastUpdated: row.updated_at };
      byUser.set(row.user_id, entry);
    }
    entry.inv[row.piece_id] = row.quantity;
    if (row.updated_at > entry.lastUpdated) {
      entry.lastUpdated = row.updated_at;
    }
  }

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const matches: TradeMatch[] = [];

  for (const [partnerId, data] of byUser.entries()) {
    const partner = profileMap.get(partnerId);
    if (!partner) continue;

    const theyCanGiveYou: { pieceId: string; extraQty: number }[] = [];
    const youCanGiveThem: { pieceId: string; extraQty: number }[] = [];

    for (const piece of ALL_PIECES) {
      const myQty = myInventory[piece.id] ?? 0;
      const theirQty = data.inv[piece.id] ?? 0;

      if (myQty === 0 && theirQty >= 2) {
        theyCanGiveYou.push({ pieceId: piece.id, extraQty: theirQty - 1 });
      }
      if (myQty >= 2 && theirQty === 0) {
        youCanGiveThem.push({ pieceId: piece.id, extraQty: myQty - 1 });
      }
    }

    if (theyCanGiveYou.length === 0 && youCanGiveThem.length === 0) continue;

    const mutualScore = Math.min(theyCanGiveYou.length, youCanGiveThem.length);
    matches.push({
      partner,
      theyCanGiveYou,
      youCanGiveThem,
      mutualScore,
      lastUpdated: data.lastUpdated,
    });
  }

  matches.sort((a, b) => {
    if (b.mutualScore !== a.mutualScore) return b.mutualScore - a.mutualScore;
    if (b.theyCanGiveYou.length !== a.theyCanGiveYou.length) {
      return b.theyCanGiveYou.length - a.theyCanGiveYou.length;
    }
    return b.lastUpdated.localeCompare(a.lastUpdated);
  });

  return matches;
}

/**
 * Tạo đoạn text tóm tắt kho chuẩn Markdown của Discord để copy dán thẳng lên kênh chat
 */
export function buildDiscordSummaryText(myInventory: Record<string, number>): string {
  const missingLines: string[] = [];
  const extraLines: string[] = [];

  for (const set of PUZZLE_SETS) {
    const missingInSet: string[] = [];
    const extraInSet: string[] = [];

    for (const piece of set.pieces) {
      const qty = myInventory[piece.id] ?? 0;
      if (qty === 0) missingInSet.push(`\`${piece.index}\``);
      if (qty >= 2) {
        const extra = qty - 1;
        extraInSet.push(
          extra > 1 ? `\`${piece.index}\` (x${extra})` : `\`${piece.index}\``
        );
      }
    }

    if (missingInSet.length > 0) {
      missingLines.push(`- **${set.name}:** ${missingInSet.join(", ")}`);
    }
    if (extraInSet.length > 0) {
      extraLines.push(`- **${set.name}:** ${extraInSet.join(", ")}`);
    }
  }

  return [
    "### 🧩 TRAO ĐỔI MẢNH TRANH",
    "**🔍 ĐANG THIẾU:**",
    missingLines.length > 0 ? missingLines.join("\n") : "- Đã sưu tầm đủ 6 bộ!",
    "",
    "**🎁 ĐANG DƯ (Có thể chia sẻ):**",
    extraLines.length > 0 ? extraLines.join("\n") : "- Chưa có mảnh dư",
    "",
    "💬 *Ai khớp kèo thì DM hoặc tag mình gửi link nhé!*",
  ].join("\n");
}

/**
 * Tạo tin nhắn mẫu khi nhắn tin Discord cho đối tác
 * Có thể truyền selectedWantId / selectedGiveId để nhắn xin/đổi đúng 1 mảnh cụ thể.
 */
export function buildTradeDmTemplate(
  match: TradeMatch,
  selectedWantId?: string,
  selectedGiveId?: string
): string {
  const partnerName = match.partner.display_name || match.partner.username;
  const wantList = selectedWantId
    ? PIECE_MAP[selectedWantId]?.name ?? selectedWantId
    : match.theyCanGiveYou
        .slice(0, 3)
        .map((x) => PIECE_MAP[x.pieceId]?.name ?? x.pieceId)
        .join(", ");
  const giveList = selectedGiveId
    ? PIECE_MAP[selectedGiveId]?.name ?? selectedGiveId
    : match.youCanGiveThem
        .slice(0, 3)
        .map((x) => PIECE_MAP[x.pieceId]?.name ?? x.pieceId)
        .join(", ");

  if (wantList && giveList) {
    return `Chào ${partnerName}! Mình đang cần mảnh [${wantList}] bạn dư, và mình có [${giveList}] bạn đang thiếu. Mình đổi link với nhau nhé!`;
  }
  if (wantList) {
    return `Chào ${partnerName}! Mình thấy bạn đang dư [${wantList}], bạn có thể chia sẻ cho mình xin 1 link được không?`;
  }
  return `Chào ${partnerName}! Mình đang dư [${giveList}] mà thấy bạn thiếu, mình gửi link cho bạn nhé!`;
}

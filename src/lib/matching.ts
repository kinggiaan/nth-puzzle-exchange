import { ALL_PIECES, PIECE_MAP, PUZZLE_SETS } from "@/data/puzzles";
import type {
  InventoryRow,
  PlayerCharacter,
  PlayerProfile,
  TradeMatch,
} from "./types";

/**
 * Tạo map piece_id -> quantity cho 1 nhân vật
 */
export function buildInventoryMap(rows: InventoryRow[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const r of rows) {
    map[r.piece_id] = r.quantity;
  }
  return map;
}

/**
 * Tìm tất cả nhân vật của người chơi khác có thể trao đổi với nhân vật hiện tại của bạn.
 * So sánh theo từng nhân vật (character_id).
 */
export function computeTradeMatches(
  currentUserId: string,
  currentCharacterId: string,
  myInventory: Record<string, number>,
  profiles: PlayerProfile[],
  characters: PlayerCharacter[],
  allInventoryRows: InventoryRow[]
): TradeMatch[] {
  const byCharacter = new Map<
    string,
    { inv: Record<string, number>; lastUpdated: string }
  >();

  for (const row of allInventoryRows) {
    if (row.character_id === currentCharacterId) continue;
    let entry = byCharacter.get(row.character_id);
    if (!entry) {
      entry = { inv: {}, lastUpdated: row.updated_at };
      byCharacter.set(row.character_id, entry);
    }
    entry.inv[row.piece_id] = row.quantity;
    if (row.updated_at > entry.lastUpdated) {
      entry.lastUpdated = row.updated_at;
    }
  }

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const characterMap = new Map(characters.map((c) => [c.id, c]));
  const matches: TradeMatch[] = [];

  for (const [partnerCharId, data] of byCharacter.entries()) {
    const partnerCharacter = characterMap.get(partnerCharId);
    if (!partnerCharacter) continue;

    const partner = profileMap.get(partnerCharacter.user_id);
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
      partnerCharacter,
      theyCanGiveYou,
      youCanGiveThem,
      mutualScore,
      lastUpdated: data.lastUpdated,
    });
  }

  matches.sort((a, b) => {
    const aIsSelf = a.partner.id === currentUserId ? 1 : 0;
    const bIsSelf = b.partner.id === currentUserId ? 1 : 0;
    if (bIsSelf !== aIsSelf) return bIsSelf - aIsSelf;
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
export function buildDiscordSummaryText(
  myInventory: Record<string, number>,
  characterName?: string
): string {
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

  const header = characterName
    ? `### 🧩 TRAO ĐỔI MẢNH TRANH (${characterName})`
    : "### 🧩 TRAO ĐỔI MẢNH TRANH";

  return [
    header,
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
 */
export function buildTradeDmTemplate(
  match: TradeMatch,
  selectedWantId?: string,
  selectedGiveId?: string
): string {
  const partnerName = match.partner.display_name || match.partner.username;
  const charSuffix = ` (nhân vật ${match.partnerCharacter.name})`;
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
    return `Chào ${partnerName}${charSuffix}! Mình đang cần mảnh [${wantList}] bạn dư, và mình có [${giveList}] bạn đang thiếu. Mình đổi link với nhau nhé!`;
  }
  if (wantList) {
    return `Chào ${partnerName}${charSuffix}! Mình thấy bạn đang dư [${wantList}], bạn có thể chia sẻ cho mình xin 1 link được không?`;
  }
  return `Chào ${partnerName}${charSuffix}! Mình đang dư [${giveList}] mà thấy bạn thiếu, mình gửi link cho bạn nhé!`;
}

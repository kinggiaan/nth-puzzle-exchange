export interface PlayerProfile {
  id: string;
  discord_id: string | null;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  updated_at: string;
}

export interface PlayerCharacter {
  id: string;
  user_id: string;
  name: string;
  is_default: boolean;
  created_at: string;
}

export interface InventoryRow {
  user_id: string;
  character_id: string;
  piece_id: string;
  quantity: number;
  updated_at: string;
}

export type QuickLinkStatus = "available" | "claimed" | "expired";

export interface QuickLinkPublic {
  id: string;
  owner_id: string;
  piece_id: string;
  note: string | null;
  status: QuickLinkStatus;
  claimed_by: string | null;
  claimed_at: string | null;
  created_at: string;
}

export interface TradeMatch {
  partner: PlayerProfile;
  partnerCharacter: PlayerCharacter;
  /** Những mảnh nhân vật của đối phương đang dư (>=2) mà nhân vật hiện tại của bạn đang thiếu (0) */
  theyCanGiveYou: { pieceId: string; extraQty: number }[];
  /** Những mảnh nhân vật hiện tại của bạn đang dư (>=2) mà nhân vật của đối phương đang thiếu (0) */
  youCanGiveThem: { pieceId: string; extraQty: number }[];
  /** Điểm ghép kèo 2 chiều: số cặp có thể đổi chéo */
  mutualScore: number;
  lastUpdated: string;
}

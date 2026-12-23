"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  ExternalLink,
  MessageSquare,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { ALL_PIECES, PIECE_MAP, PUZZLE_SETS } from "@/data/puzzles";
import { buildTradeDmTemplate } from "@/lib/matching";
import type { InventoryRow, PlayerProfile, TradeMatch } from "@/lib/types";

interface TradeMatchTabProps {
  matches: TradeMatch[];
  profiles: PlayerProfile[];
  allInventoryRows: InventoryRow[];
  currentUserId: string | null;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

export function TradeMatchTab({
  matches,
  profiles,
  allInventoryRows,
  currentUserId,
}: TradeMatchTabProps) {
  const [mode, setMode] = useState<"smart" | "by-piece" | "community">("smart");
  const [filterSetId, setFilterSetId] = useState<string>(PUZZLE_SETS[0].id);
  const [filterPieceId, setFilterPieceId] = useState<string>(
    PUZZLE_SETS[0].pieces[9]?.id ?? PUZZLE_SETS[0].pieces[0].id
  );
  const [communitySearch, setCommunitySearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedWantByPartner, setSelectedWantByPartner] = useState<
    Record<string, string>
  >({});
  const [selectedGiveByPartner, setSelectedGiveByPartner] = useState<
    Record<string, string>
  >({});

  const selectedSet =
    PUZZLE_SETS.find((s) => s.id === filterSetId) ?? PUZZLE_SETS[0];

  const handleSetChange = (newSetId: string) => {
    setFilterSetId(newSetId);
    const s = PUZZLE_SETS.find((x) => x.id === newSetId);
    if (s && s.pieces.length > 0) {
      setFilterPieceId(s.pieces[0].id);
    }
  };

  // Danh sách người đang dư mảnh được chọn trong tab "Tìm theo mảnh"
  const pieceHolders = useMemo(() => {
    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    return allInventoryRows
      .filter(
        (r) =>
          r.piece_id === filterPieceId &&
          r.quantity >= 2 &&
          r.user_id !== currentUserId
      )
      .map((r) => ({
        profile: profileMap.get(r.user_id),
        extraQty: r.quantity - 1,
        updatedAt: r.updated_at,
      }))
      .filter(
        (x): x is { profile: PlayerProfile; extraQty: number; updatedAt: string } =>
          Boolean(x.profile)
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [allInventoryRows, filterPieceId, profiles, currentUserId]);

  // Tab Cộng đồng: hiển thị toàn bộ người chơi (không so sánh với kho của mình)
  const communityPlayers = useMemo(() => {
    const invByUser = new Map<
      string,
      { inv: Record<string, number>; hasAnyRow: boolean; lastUpdated: string }
    >();

    for (const row of allInventoryRows) {
      let entry = invByUser.get(row.user_id);
      if (!entry) {
        entry = { inv: {}, hasAnyRow: true, lastUpdated: row.updated_at };
        invByUser.set(row.user_id, entry);
      }
      entry.inv[row.piece_id] = row.quantity;
      if (row.updated_at > entry.lastUpdated) {
        entry.lastUpdated = row.updated_at;
      }
    }

    const q = communitySearch.trim().toLowerCase();

    return profiles
      .filter((p) => p.id !== currentUserId)
      .filter((p) => {
        if (!q) return true;
        return (
          p.username.toLowerCase().includes(q) ||
          (p.display_name ?? "").toLowerCase().includes(q)
        );
      })
      .map((p) => {
        const data = invByUser.get(p.id);
        const extras: { pieceId: string; extraQty: number }[] = [];
        const missing: string[] = [];

        if (data?.hasAnyRow) {
          for (const piece of ALL_PIECES) {
            const qty = data.inv[piece.id] ?? 0;
            if (qty >= 2) {
              extras.push({ pieceId: piece.id, extraQty: qty - 1 });
            } else if (qty === 0) {
              missing.push(piece.id);
            }
          }
        }

        return {
          profile: p,
          extras,
          missing,
          hasUpdated: Boolean(data?.hasAnyRow),
          lastUpdated: data?.lastUpdated ?? p.updated_at,
        };
      })
      .sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated));
  }, [profiles, allInventoryRows, currentUserId, communitySearch]);

  const handleCopyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const renderMatchCard = (match: TradeMatch, keyPrefix: string) => {
    const isMutual = match.mutualScore > 0;
    const discordUrl = match.partner.discord_id
      ? `https://discord.com/users/${match.partner.discord_id}`
      : null;
    const selectedWant = selectedWantByPartner[match.partner.id];
    const selectedGive = selectedGiveByPartner[match.partner.id];
    const dmTemplate = buildTradeDmTemplate(match, selectedWant, selectedGive);

    return (
      <div
        key={`${keyPrefix}-${match.partner.id}`}
        className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
          isMutual
            ? "border-indigo-500/50 bg-slate-900/90 shadow-md shadow-indigo-950/20"
            : "border-slate-800 bg-slate-900/60"
        }`}
      >
        <div>
          {/* Header đối tác */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {match.partner.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={match.partner.avatar_url}
                  alt={match.partner.username}
                  className="h-10 w-10 rounded-full object-cover border border-slate-700"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#5865F2] text-sm font-bold text-white">
                  {(match.partner.display_name || match.partner.username)
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-bold text-slate-100">
                    {match.partner.display_name || match.partner.username}
                  </p>
                  {isMutual && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <ArrowLeftRight className="w-3 h-3" />
                      Khớp 2 chiều
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  @{match.partner.username} • Cập nhật{" "}
                  {formatRelativeTime(match.lastUpdated)}
                </p>
              </div>
            </div>
          </div>

          {/* Chi tiết mảnh đổi (bấm vào mảnh để chọn đúng 1 mảnh muốn nhắn) */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-2.5">
              <p className="text-[11px] font-semibold text-emerald-300 mb-1.5">
                Họ dư - Bạn nhận được:
              </p>
              {match.theyCanGiveYou.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {match.theyCanGiveYou.map((item) => {
                    const isPicked = selectedWant === item.pieceId;
                    return (
                      <button
                        type="button"
                        key={item.pieceId}
                        onClick={() =>
                          setSelectedWantByPartner((prev) => ({
                            ...prev,
                            [match.partner.id]: isPicked ? "" : item.pieceId,
                          }))
                        }
                        className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                          isPicked
                            ? "bg-emerald-500/25 border-emerald-400 text-emerald-100 font-semibold"
                            : "bg-slate-900 border-emerald-500/30 text-slate-200 hover:border-emerald-400/70"
                        }`}
                      >
                        {PIECE_MAP[item.pieceId]?.name ?? item.pieceId}
                        {item.extraQty > 1 ? ` (x${item.extraQty})` : ""}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Không có</p>
              )}
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-2.5">
              <p className="text-[11px] font-semibold text-amber-300 mb-1.5">
                Bạn dư - Có thể đưa họ:
              </p>
              {match.youCanGiveThem.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {match.youCanGiveThem.map((item) => {
                    const isPicked = selectedGive === item.pieceId;
                    return (
                      <button
                        type="button"
                        key={item.pieceId}
                        onClick={() =>
                          setSelectedGiveByPartner((prev) => ({
                            ...prev,
                            [match.partner.id]: isPicked ? "" : item.pieceId,
                          }))
                        }
                        className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                          isPicked
                            ? "bg-amber-500/25 border-amber-400 text-amber-100 font-semibold"
                            : "bg-slate-900 border-amber-500/30 text-slate-200 hover:border-amber-400/70"
                        }`}
                      >
                        {PIECE_MAP[item.pieceId]?.name ?? item.pieceId}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Không có</p>
              )}
            </div>
          </div>
        </div>

        {/* Hành động */}
        <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800/80">
          {discordUrl ? (
            <a
              href={discordUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-xl bg-[#5865F2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4] transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Nhắn Discord
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>
          ) : (
            <button
              onClick={() =>
                handleCopyText(
                  `user-${match.partner.id}`,
                  `@${match.partner.username}`
                )
              }
              className="flex items-center gap-1.5 rounded-xl bg-[#5865F2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4]"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy @{match.partner.username}
            </button>
          )}

          <button
            onClick={() =>
              handleCopyText(`dm-${keyPrefix}-${match.partner.id}`, dmTemplate)
            }
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            {copiedId === `dm-${keyPrefix}-${match.partner.id}` ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Đã copy lời nhắn
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy tin nhắn mẫu
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Thanh chuyển chế độ tìm kiếm */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setMode("smart")}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              mode === "smart"
                ? "bg-indigo-600 text-white"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Ghép kèo thông minh ({matches.length})
          </button>
          <button
            onClick={() => setMode("by-piece")}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              mode === "by-piece"
                ? "bg-indigo-600 text-white"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <Search className="w-4 h-4" />
            Tìm theo mảnh
          </button>
          <button
            onClick={() => setMode("community")}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              mode === "community"
                ? "bg-indigo-600 text-white"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <Users className="w-4 h-4" />
            Cộng đồng ({communityPlayers.length})
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Bấm vào tên mảnh để chọn đúng 1 mảnh khi copy tin nhắn mẫu.
        </p>
      </div>

      {mode === "smart" &&
        (matches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
            <p className="text-sm font-medium text-slate-300">
              Hiện chưa có kèo nào khớp với kho của bạn.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Hãy cập nhật các mảnh đang thiếu và đang dư ở tab &quot;Kho của
              tôi&quot; để hệ thống tự động ghép cặp.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matches.map((match) => renderMatchCard(match, "smart"))}
          </div>
        ))}

      {mode === "by-piece" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Chọn bộ tranh
              </label>
              <select
                value={filterSetId}
                onChange={(e) => handleSetChange(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {PUZZLE_SETS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.totalPieces} mảnh)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Chọn mảnh đang tìm
              </label>
              <select
                value={filterPieceId}
                onChange={(e) => setFilterPieceId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {selectedSet.pieces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {pieceHolders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
              Hiện chưa có ai đánh dấu dư mảnh{" "}
              <strong className="text-slate-200">
                {PIECE_MAP[filterPieceId]?.name}
              </strong>
              .
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {pieceHolders.map(({ profile, extraQty, updatedAt }) => {
                const discordUrl = profile.discord_id
                  ? `https://discord.com/users/${profile.discord_id}`
                  : null;
                return (
                  <div
                    key={profile.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-100">
                          {profile.display_name || profile.username}
                        </p>
                        <p className="text-xs text-slate-400">
                          @{profile.username} • {formatRelativeTime(updatedAt)}
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                        Dư {extraQty}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      {discordUrl && (
                        <a
                          href={discordUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#5865F2] px-3 py-2 text-xs font-semibold text-white hover:bg-[#4752C4]"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Nhắn Discord
                        </a>
                      )}
                      <button
                        onClick={() =>
                          handleCopyText(
                            `holder-${profile.id}`,
                            `Chào ${profile.display_name || profile.username}! Mình thấy bạn đang dư mảnh ${PIECE_MAP[filterPieceId]?.name}, bạn có thể chia sẻ hoặc đổi với mình được không?`
                          )
                        }
                        className="flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200 hover:bg-slate-700"
                      >
                        {copiedId === `holder-${profile.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        Copy mẫu
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {mode === "community" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={communitySearch}
                onChange={(e) => setCommunitySearch(e.target.value)}
                placeholder="Tìm người chơi theo tên hoặc @username Discord..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <p className="text-xs text-slate-400">
              Hiển thị toàn bộ người chơi và các mảnh họ đang dư / thiếu.
            </p>
          </div>

          {communityPlayers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
              Chưa có người chơi nào phù hợp.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {communityPlayers.map(
                ({ profile, extras, missing, hasUpdated, lastUpdated }) => {
                  const discordUrl = profile.discord_id
                    ? `https://discord.com/users/${profile.discord_id}`
                    : null;

                  return (
                    <div
                      key={profile.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          {profile.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={profile.avatar_url}
                              alt={profile.username}
                              className="h-9 w-9 rounded-full object-cover border border-slate-700"
                            />
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#5865F2] text-xs font-bold text-white">
                              {(profile.display_name || profile.username)
                                .charAt(0)
                                .toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-bold text-slate-100">
                              {profile.display_name || profile.username}
                            </p>
                            <p className="text-xs text-slate-400">
                              @{profile.username} • Cập nhật{" "}
                              {formatRelativeTime(lastUpdated)}
                            </p>
                          </div>
                        </div>

                        {discordUrl && (
                          <a
                            href={discordUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1.5 rounded-xl bg-[#5865F2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4]"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Nhắn Discord
                          </a>
                        )}
                      </div>

                      {!hasUpdated ? (
                        <p className="text-xs text-slate-500 rounded-xl border border-slate-800 bg-slate-950/50 p-2.5">
                          Người chơi này chưa cập nhật kho mảnh ghép.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-2.5">
                            <p className="text-[11px] font-semibold text-amber-300 mb-1.5">
                              Đang dư ({extras.length}):
                            </p>
                            {extras.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                                {extras.map((item) => (
                                  <span
                                    key={item.pieceId}
                                    className="rounded-md bg-slate-900 border border-amber-500/30 px-2 py-0.5 text-xs text-slate-200"
                                  >
                                    {PIECE_MAP[item.pieceId]?.name ??
                                      item.pieceId}
                                    {item.extraQty > 1
                                      ? ` (x${item.extraQty})`
                                      : ""}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-slate-500">
                                Chưa có mảnh dư
                              </p>
                            )}
                          </div>

                          <div className="rounded-xl border border-slate-700/60 bg-slate-950/60 p-2.5">
                            <p className="text-[11px] font-semibold text-slate-300 mb-1.5">
                              Đang thiếu ({missing.length}):
                            </p>
                            {missing.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                                {missing.slice(0, 15).map((pieceId) => (
                                  <span
                                    key={pieceId}
                                    className="rounded-md bg-slate-900 border border-slate-700 px-2 py-0.5 text-xs text-slate-300"
                                  >
                                    {PIECE_MAP[pieceId]?.name ?? pieceId}
                                  </span>
                                ))}
                                {missing.length > 15 && (
                                  <span className="text-xs text-slate-500 px-1">
                                    +{missing.length - 15} mảnh khác
                                  </span>
                                )}
                              </div>
                            ) : (
                              <p className="text-xs text-emerald-400">
                                Đã đủ hết!
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

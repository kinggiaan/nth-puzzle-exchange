"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  ExternalLink,
  History,
  MessageSquare,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { PIECE_MAP, PUZZLE_SETS } from "@/data/puzzles";
import { buildTradeDmTemplate } from "@/lib/matching";
import type { InventoryRow, PlayerProfile, TradeMatch } from "@/lib/types";

interface TradeMatchTabProps {
  matches: TradeMatch[];
  profiles: PlayerProfile[];
  allInventoryRows: InventoryRow[];
  currentUserId: string | null;
  onCompleteTrade: (receivedPieceId: string, givenPieceId?: string) => void;
  onUndoTrade: (receivedPieceId: string, givenPieceId?: string) => void;
  canEdit: boolean;
  onRequireLogin: () => void;
}

interface CompletedTradeRecord {
  partner: PlayerProfile;
  receivedPieceId: string;
  givenPieceId?: string;
  completedAt: number;
}

const TRADED_HISTORY_KEY = "nth_traded_partners_v1";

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
  onCompleteTrade,
  onUndoTrade,
  canEdit,
  onRequireLogin,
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

  // Giữ thẻ vừa đổi xong trong phiên hiện tại + nút Hoàn tác
  const [sessionCompleted, setSessionCompleted] = useState<
    Record<string, CompletedTradeRecord>
  >({});
  // Lưu danh sách ID người đã từng đổi vào localStorage để đánh dấu ở tab Cộng đồng
  const [tradedPartnerIds, setTradedPartnerIds] = useState<string[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(TRADED_HISTORY_KEY);
        if (raw) {
          setTradedPartnerIds(JSON.parse(raw));
        }
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const markPartnerTraded = (partnerId: string) => {
    setTradedPartnerIds((prev) => {
      if (prev.includes(partnerId)) return prev;
      const next = [partnerId, ...prev].slice(0, 50);
      try {
        localStorage.setItem(TRADED_HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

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

  // Danh sách toàn bộ cộng đồng (ưu tiên người đã từng đổi + người mới cập nhật)
  const communityPlayers = useMemo(() => {
    const invByUser = new Map<
      string,
      { extras: { pieceId: string; extraQty: number }[]; missingCount: number; lastUpdated: string }
    >();

    for (const row of allInventoryRows) {
      let entry = invByUser.get(row.user_id);
      if (!entry) {
        entry = { extras: [], missingCount: 0, lastUpdated: row.updated_at };
        invByUser.set(row.user_id, entry);
      }
      if (row.quantity >= 2) {
        entry.extras.push({ pieceId: row.piece_id, extraQty: row.quantity - 1 });
      } else if (row.quantity === 0) {
        entry.missingCount += 1;
      }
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
        return {
          profile: p,
          extras: data?.extras ?? [],
          lastUpdated: data?.lastUpdated ?? p.updated_at,
          hasTradedBefore: tradedPartnerIds.includes(p.id),
        };
      })
      .sort((a, b) => {
        if (a.hasTradedBefore !== b.hasTradedBefore) {
          return a.hasTradedBefore ? -1 : 1;
        }
        return b.lastUpdated.localeCompare(a.lastUpdated);
      });
  }, [profiles, allInventoryRows, currentUserId, communitySearch, tradedPartnerIds]);

  const handleCopyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Các thẻ vừa đổi xong trong phiên nhưng không còn trong matches hiện tại
  const completedOnlyRecords = useMemo(() => {
    const matchIds = new Set(matches.map((m) => m.partner.id));
    return Object.values(sessionCompleted).filter(
      (rec) => !matchIds.has(rec.partner.id)
    );
  }, [sessionCompleted, matches]);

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
          Liên hệ riêng qua Discord để gửi link, tránh bị người khác click mất.
        </p>
      </div>

      {mode === "smart" && (
        <div className="space-y-4">
          {/* Thẻ vừa đổi xong trong phiên hiện tại (giữ lại + nút Hoàn tác) */}
          {completedOnlyRecords.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {completedOnlyRecords.map((rec) => {
                const discordUrl = rec.partner.discord_id
                  ? `https://discord.com/users/${rec.partner.discord_id}`
                  : null;
                return (
                  <div
                    key={rec.partner.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-100">
                          {rec.partner.display_name || rec.partner.username}
                        </p>
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Vừa đổi xong
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">
                        Đã nhận:{" "}
                        <strong>
                          {PIECE_MAP[rec.receivedPieceId]?.name ??
                            rec.receivedPieceId}
                        </strong>
                        {rec.givenPieceId && (
                          <>
                            {" "}
                            • Đã đưa:{" "}
                            <strong>
                              {PIECE_MAP[rec.givenPieceId]?.name ??
                                rec.givenPieceId}
                            </strong>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {discordUrl && (
                        <a
                          href={discordUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 rounded-xl bg-[#5865F2] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4]"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Discord
                        </a>
                      )}
                      <button
                        onClick={() => {
                          onUndoTrade(rec.receivedPieceId, rec.givenPieceId);
                          setSessionCompleted((prev) => {
                            const next = { ...prev };
                            delete next[rec.partner.id];
                            return next;
                          });
                        }}
                        className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                        title="Hoàn tác cập nhật kho"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Hoàn tác
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {matches.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
              <p className="text-sm font-medium text-slate-300">
                Hiện không còn kèo nào khớp với kho của bạn.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Bạn có thể sang tab <strong>Cộng đồng</strong> để theo dõi người
                đã từng đổi hoặc xem ai vừa cập nhật mảnh mới!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {matches.map((match) => {
                const isMutual = match.mutualScore > 0;
                const discordUrl = match.partner.discord_id
                  ? `https://discord.com/users/${match.partner.discord_id}`
                  : null;
                const selectedWant = selectedWantByPartner[match.partner.id];
                const selectedGive = selectedGiveByPartner[match.partner.id];
                const dmTemplate = buildTradeDmTemplate(
                  match,
                  selectedWant,
                  selectedGive
                );
                const firstReceive =
                  selectedWant ?? match.theyCanGiveYou[0]?.pieceId;
                const firstGive =
                  selectedGive ?? match.youCanGiveThem[0]?.pieceId;
                const hasTradedBefore = tradedPartnerIds.includes(
                  match.partner.id
                );

                return (
                  <div
                    key={match.partner.id}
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
                              {(
                                match.partner.display_name ||
                                match.partner.username
                              )
                                .charAt(0)
                                .toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-bold text-slate-100">
                                {match.partner.display_name ||
                                  match.partner.username}
                              </p>
                              {isMutual && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                  <ArrowLeftRight className="w-3 h-3" />
                                  Khớp 2 chiều
                                </span>
                              )}
                              {hasTradedBefore && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 border border-indigo-500/30 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                                  <History className="w-3 h-3" />
                                  Đã từng đổi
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
                            Họ dư (Bấm để chọn mảnh muốn xin):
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
                                        [match.partner.id]: isPicked
                                          ? ""
                                          : item.pieceId,
                                      }))
                                    }
                                    className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                                      isPicked
                                        ? "bg-emerald-500/25 border-emerald-400 text-emerald-100 font-semibold"
                                        : "bg-slate-900 border-emerald-500/30 text-slate-200 hover:border-emerald-400/70"
                                    }`}
                                  >
                                    {PIECE_MAP[item.pieceId]?.name ??
                                      item.pieceId}
                                    {item.extraQty > 1
                                      ? ` (x${item.extraQty})`
                                      : ""}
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
                            Bạn dư (Bấm để chọn mảnh đổi lại):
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
                                        [match.partner.id]: isPicked
                                          ? ""
                                          : item.pieceId,
                                      }))
                                    }
                                    className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                                      isPicked
                                        ? "bg-amber-500/25 border-amber-400 text-amber-100 font-semibold"
                                        : "bg-slate-900 border-amber-500/30 text-slate-200 hover:border-amber-400/70"
                                    }`}
                                  >
                                    {PIECE_MAP[item.pieceId]?.name ??
                                      item.pieceId}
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
                          handleCopyText(`dm-${match.partner.id}`, dmTemplate)
                        }
                        className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        {copiedId === `dm-${match.partner.id}` ? (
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

                      {firstReceive && (
                        <button
                          onClick={() => {
                            if (!canEdit) {
                              onRequireLogin();
                              return;
                            }
                            markPartnerTraded(match.partner.id);
                            setSessionCompleted((prev) => ({
                              ...prev,
                              [match.partner.id]: {
                                partner: match.partner,
                                receivedPieceId: firstReceive,
                                givenPieceId: firstGive,
                                completedAt: Date.now(),
                              },
                            }));
                            onCompleteTrade(firstReceive, firstGive);
                          }}
                          className="ml-auto flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                          title="Đánh dấu đã nhận mảnh vừa chọn và giữ đối tác trong mục Cộng đồng"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Đã đổi xong
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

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
                placeholder="Tìm theo tên hoặc @username Discord..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <p className="text-xs text-slate-400">
              Người bạn <strong>Đã từng đổi</strong> luôn được ưu tiên xếp đầu
              để dễ theo dõi mảnh mới.
            </p>
          </div>

          {communityPlayers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
              Không tìm thấy người chơi phù hợp.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {communityPlayers.map(
                ({ profile, extras, lastUpdated, hasTradedBefore }) => {
                  const discordUrl = profile.discord_id
                    ? `https://discord.com/users/${profile.discord_id}`
                    : null;

                  return (
                    <div
                      key={profile.id}
                      className={`flex flex-col justify-between rounded-2xl border p-4 ${
                        hasTradedBefore
                          ? "border-indigo-500/40 bg-slate-900/90"
                          : "border-slate-800 bg-slate-900/60"
                      }`}
                    >
                      <div>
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
                              <div className="flex items-center gap-1.5">
                                <p className="text-sm font-bold text-slate-100">
                                  {profile.display_name || profile.username}
                                </p>
                                {hasTradedBefore && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 border border-indigo-500/30 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                                    <History className="w-3 h-3" />
                                    Đã từng đổi
                                  </span>
                                )}
                              </div>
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

                        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
                          <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                            Đang dư ({extras.length} loại mảnh):
                          </p>
                          {extras.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {extras.slice(0, 12).map((item) => (
                                <span
                                  key={item.pieceId}
                                  className="rounded-md bg-slate-900 border border-slate-700 px-2 py-0.5 text-xs text-slate-200"
                                >
                                  {PIECE_MAP[item.pieceId]?.name ??
                                    item.pieceId}
                                  {item.extraQty > 1
                                    ? ` (x${item.extraQty})`
                                    : ""}
                                </span>
                              ))}
                              {extras.length > 12 && (
                                <span className="text-xs text-slate-400 px-1">
                                  +{extras.length - 12} mảnh khác
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Hiện chưa có mảnh dư nào.
                            </p>
                          )}
                        </div>
                      </div>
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

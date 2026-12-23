"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Gift,
  Lock,
  PlusCircle,
} from "lucide-react";
import { PIECE_MAP, PUZZLE_SETS, RARITY_META } from "@/data/puzzles";
import type { PlayerProfile, QuickLinkPublic } from "@/lib/types";

interface QuickLinksTabProps {
  quickLinks: QuickLinkPublic[];
  profiles: PlayerProfile[];
  currentUserId: string | null;
  myInventory: Record<string, number>;
  canEdit: boolean;
  onRequireLogin: () => void;
  onCreateLink: (pieceId: string, shareUrl: string, note: string) => Promise<void>;
  onClaimLink: (
    linkId: string
  ) => Promise<{ ok: boolean; share_url?: string; error?: string }>;
  onReportExpired: (linkId: string) => Promise<void>;
}

export function QuickLinksTab({
  quickLinks,
  profiles,
  currentUserId,
  myInventory,
  canEdit,
  onRequireLogin,
  onCreateLink,
  onClaimLink,
  onReportExpired,
}: QuickLinksTabProps) {
  const [selectedSetId, setSelectedSetId] = useState(PUZZLE_SETS[0].id);
  const [selectedPieceId, setSelectedPieceId] = useState(
    PUZZLE_SETS[0].pieces[0].id
  );
  const [shareUrl, setShareUrl] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [claimedResult, setClaimedResult] = useState<{
    pieceName: string;
    url: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const selectedSet =
    PUZZLE_SETS.find((s) => s.id === selectedSetId) ?? PUZZLE_SETS[0];

  const handleSetChange = (newSetId: string) => {
    setSelectedSetId(newSetId);
    const s = PUZZLE_SETS.find((x) => x.id === newSetId);
    if (s && s.pieces.length > 0) {
      setSelectedPieceId(s.pieces[0].id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      onRequireLogin();
      return;
    }
    if (!shareUrl.trim()) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onCreateLink(selectedPieceId, shareUrl.trim(), note.trim());
      setShareUrl("");
      setNote("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Không thể đăng link lúc này."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaim = async (link: QuickLinkPublic) => {
    if (!canEdit) {
      onRequireLogin();
      return;
    }
    setErrorMsg(null);
    const res = await onClaimLink(link.id);
    if (!res.ok) {
      setErrorMsg(res.error || "Link đã có người nhận trước đó.");
      return;
    }
    if (res.share_url) {
      setClaimedResult({
        pieceName: PIECE_MAP[link.piece_id]?.name ?? link.piece_id,
        url: res.share_url,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Kết quả vừa nhận thành công */}
      {claimedResult && (
        <div className="rounded-2xl border border-emerald-500/50 bg-emerald-500/10 p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-emerald-300">
                Bạn đã nhận thành công link: {claimedResult.pieceName}
              </p>
              <p className="mt-1 break-all text-xs text-slate-300 font-mono bg-slate-950/60 rounded-lg px-2.5 py-1.5 border border-slate-800">
                {claimedResult.url}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={claimedResult.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Mở link ngay
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(claimedResult.url);
                  setCopiedUrl(true);
                  setTimeout(() => setCopiedUrl(false), 2000);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
              >
                {copiedUrl ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copy
              </button>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Form đăng link tặng miễn phí */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-indigo-400" />
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-100">
              Phát link tặng mảnh miễn phí (1 lượt nhận)
            </h2>
            <p className="text-xs text-slate-400">
              Link được ẩn hoàn toàn cho đến khi có người đầu tiên bấm &quot;Nhận
              ngay&quot;, sau đó hệ thống tự động khóa link.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Bộ tranh</label>
            <select
              value={selectedSetId}
              onChange={(e) => handleSetChange(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {PUZZLE_SETS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Mảnh ghép</label>
            <select
              value={selectedPieceId}
              onChange={(e) => setSelectedPieceId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {selectedSet.pieces.map((p) => {
                const extra = Math.max(0, (myInventory[p.id] ?? 0) - 1);
                return (
                  <option key={p.id} value={p.id}>
                    {p.name} {extra > 0 ? `(Bạn dư ${extra})` : ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">
              Đường link chia sẻ từ game
            </label>
            <input
              type="url"
              required
              placeholder="https://..."
              value={shareUrl}
              onChange={(e) => setShareUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <input
            type="text"
            placeholder="Ghi chú ngắn (VD: Tặng anh em nào cần, nhận xong react nhé...)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Gift className="w-4 h-4" />
            {submitting ? "Đang đăng..." : "Đăng phát link"}
          </button>
        </div>
      </form>

      {/* Danh sách link đang phát */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-300">
          Danh sách link vừa chia sẻ ({quickLinks.length})
        </h3>

        {quickLinks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
            Chưa có link nào được đăng. Hãy là người đầu tiên chia sẻ mảnh dư!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {quickLinks.map((link) => {
              const piece = PIECE_MAP[link.piece_id];
              const rarity = piece ? RARITY_META[piece.rarity] : RARITY_META.unknown;
              const owner = profileMap.get(link.owner_id);
              const isMine = link.owner_id === currentUserId;
              const isAvailable = link.status === "available";

              return (
                <div
                  key={link.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                    isAvailable
                      ? "border-indigo-500/40 bg-slate-900/90"
                      : "border-slate-800/80 bg-slate-950/60 opacity-65"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-100">
                          {piece?.name ?? link.piece_id}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${rarity.badgeClass}`}
                        >
                          {rarity.label}
                        </span>
                      </div>

                      {isAvailable ? (
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          Còn hiệu lực
                        </span>
                      ) : link.status === "claimed" ? (
                        <span className="flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
                          <Lock className="w-3 h-3" />
                          Đã có người nhận
                        </span>
                      ) : (
                        <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-300">
                          Đã hết hạn
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs text-slate-400">
                      Người tặng:{" "}
                      <span className="text-slate-200 font-medium">
                        {owner?.display_name || owner?.username || "Người chơi"}
                      </span>
                    </p>
                    {link.note && (
                      <p className="mt-2 rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-300 border border-slate-800/80">
                        {link.note}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-3 border-t border-slate-800/80">
                    {isAvailable ? (
                      <>
                        <button
                          onClick={() => handleClaim(link)}
                          disabled={isMine}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500"
                        >
                          <Gift className="w-3.5 h-3.5" />
                          {isMine
                            ? "Link của bạn"
                            : "Nhận ngay (khóa sau 1 click)"}
                        </button>
                        {!isMine && (
                          <button
                            onClick={() => onReportExpired(link.id)}
                            className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-700"
                            title="Báo link đã hết hạn"
                          >
                            Hết hạn?
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="text-xs text-slate-500">
                        Link này đã được khóa để tránh click nhầm.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

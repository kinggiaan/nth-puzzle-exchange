"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  CheckCheck,
  Copy,
  Edit3,
  FileJson,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { PUZZLE_SETS, RARITY_META } from "@/data/puzzles";
import { buildDiscordSummaryText } from "@/lib/matching";
import {
  parseVngEventJson,
  VNG_BOOKMARKLET_CODE,
} from "@/lib/vngImport";
import type { PlayerCharacter } from "@/lib/types";

interface MyCollectionTabProps {
  characters: PlayerCharacter[];
  activeCharacterId: string | null;
  onSelectCharacter: (charId: string) => void;
  onCreateCharacter: (name: string) => Promise<void>;
  onRenameCharacter: (charId: string, name: string) => Promise<void>;
  onDeleteCharacter: (charId: string) => Promise<void>;
  inventory: Record<string, number>;
  onUpdateQuantity: (pieceId: string, newQuantity: number) => void;
  onBulkUpdate: (updates: Record<string, number>) => void;
  canEdit: boolean;
  onRequireLogin: () => void;
}

export function MyCollectionTab({
  characters,
  activeCharacterId,
  onSelectCharacter,
  onCreateCharacter,
  onRenameCharacter,
  onDeleteCharacter,
  inventory,
  onUpdateQuantity,
  onBulkUpdate,
  canEdit,
  onRequireLogin,
}: MyCollectionTabProps) {
  const [selectedSetId, setSelectedSetId] = useState<string>(PUZZLE_SETS[0].id);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [addingChar, setAddingChar] = useState(false);
  const [newCharName, setNewCharName] = useState("");
  const [renamingCharId, setRenamingCharId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const bookmarkRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (importOpen && bookmarkRef.current) {
      bookmarkRef.current.setAttribute("href", VNG_BOOKMARKLET_CODE);
    }
  }, [importOpen]);

  const activeCharacter =
    characters.find((c) => c.id === activeCharacterId) ?? characters[0] ?? null;

  const activeSet =
    PUZZLE_SETS.find((s) => s.id === selectedSetId) ?? PUZZLE_SETS[0];

  const totalOwned = PUZZLE_SETS.reduce((acc, set) => {
    return (
      acc +
      set.pieces.filter((p) => (inventory[p.id] ?? 0) >= 1).length
    );
  }, 0);
  const totalPieces = PUZZLE_SETS.reduce((acc, s) => acc + s.totalPieces, 0);
  const totalExtra = PUZZLE_SETS.reduce((acc, set) => {
    return (
      acc +
      set.pieces.reduce(
        (sum, p) => sum + Math.max(0, (inventory[p.id] ?? 0) - 1),
        0
      )
    );
  }, 0);

  const handleCopySummary = async () => {
    const text = buildDiscordSummaryText(inventory, activeCharacter?.name);
    await navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleAddCharSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      onRequireLogin();
      return;
    }
    const trimmed = newCharName.trim();
    if (!trimmed) return;
    await onCreateCharacter(trimmed);
    setNewCharName("");
    setAddingChar(false);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingCharId) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    await onRenameCharacter(renamingCharId, trimmed);
    setRenamingCharId(null);
    setRenameValue("");
  };

  const handleCardClick = (pieceId: string, currentQty: number) => {
    if (!canEdit) {
      onRequireLogin();
      return;
    }
    // Click nhanh trên thẻ: 0 -> 1 -> 2 -> 0
    const nextQty = currentQty === 0 ? 1 : currentQty === 1 ? 2 : 0;
    onUpdateQuantity(pieceId, nextQty);
  };

  const handleStep = (
    e: React.MouseEvent,
    pieceId: string,
    delta: number,
    currentQty: number
  ) => {
    e.stopPropagation();
    if (!canEdit) {
      onRequireLogin();
      return;
    }
    const next = Math.max(0, Math.min(99, currentQty + delta));
    onUpdateQuantity(pieceId, next);
  };

  const handleFillSetOwned = () => {
    if (!canEdit) {
      onRequireLogin();
      return;
    }
    const updates: Record<string, number> = {};
    for (const p of activeSet.pieces) {
      if ((inventory[p.id] ?? 0) === 0) {
        updates[p.id] = 1;
      }
    }
    if (Object.keys(updates).length > 0) {
      onBulkUpdate(updates);
    }
  };

  const handleResetSet = () => {
    if (!canEdit) {
      onRequireLogin();
      return;
    }
    const updates: Record<string, number> = {};
    for (const p of activeSet.pieces) {
      if ((inventory[p.id] ?? 0) !== 0) {
        updates[p.id] = 0;
      }
    }
    if (Object.keys(updates).length > 0) {
      onBulkUpdate(updates);
    }
  };

  return (
    <div className="space-y-5">
      {/* Thanh chọn & quản lý nhiều nhân vật */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            <Users className="w-4 h-4 text-indigo-400" />
            <span>Nhân vật của bạn ({characters.length}):</span>
          </div>
          {canEdit && !addingChar && (
            <button
              type="button"
              onClick={() => setAddingChar(true)}
              className="flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Thêm nhân vật / Acc phụ
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {characters.map((char) => {
            const isSelected = char.id === activeCharacter?.id;
            if (renamingCharId === char.id) {
              return (
                <form
                  key={char.id}
                  onSubmit={handleRenameSubmit}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    autoFocus
                    className="rounded-lg border border-indigo-500 bg-slate-950 px-2.5 py-1 text-xs text-white focus:outline-none"
                    placeholder="Tên nhân vật..."
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingCharId(null)}
                    className="rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-300"
                  >
                    Hủy
                  </button>
                </form>
              );
            }

            return (
              <div
                key={char.id}
                className={`flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? "border-indigo-500 bg-indigo-600 text-white"
                    : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCharacter(char.id)}
                  className="text-left"
                >
                  {char.name}
                </button>
                {isSelected && canEdit && (
                  <div className="flex items-center gap-1 ml-1 pl-1.5 border-l border-white/20">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingCharId(char.id);
                        setRenameValue(char.name);
                      }}
                      title="Đổi tên nhân vật"
                      className="p-0.5 hover:text-indigo-200"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    {characters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Xóa nhân vật "${char.name}" và toàn bộ mảnh đã lưu của nhân vật này?`
                            )
                          ) {
                            void onDeleteCharacter(char.id);
                          }
                        }}
                        title="Xóa nhân vật"
                        className="p-0.5 hover:text-rose-200"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {addingChar && (
            <form
              onSubmit={handleAddCharSubmit}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={newCharName}
                onChange={(e) => setNewCharName(e.target.value)}
                autoFocus
                placeholder="VD: Acc phụ 2, Thiên Âm..."
                className="rounded-lg border border-indigo-500 bg-slate-950 px-2.5 py-1 text-xs text-white focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Tạo
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingChar(false);
                  setNewCharName("");
                }}
                className="rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-300"
              >
                Hủy
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Thanh tổng quan + nút copy Discord */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <span className="text-slate-400">Tổng tiến độ: </span>
            <span className="font-bold text-slate-100">
              {totalOwned}/{totalPieces}
            </span>
            <span className="text-slate-500"> bức ảnh</span>
          </div>
          <div className="h-4 w-px bg-slate-800 hidden sm:block" />
          <div>
            <span className="text-slate-400">Đang dư để đổi: </span>
            <span className="font-bold text-amber-300">{totalExtra}</span>
            <span className="text-slate-500"> mảnh</span>
          </div>
          <div className="h-4 w-px bg-slate-800 hidden sm:block" />
          <div>
            <span className="text-slate-400">Đang thiếu: </span>
            <span className="font-bold text-rose-300">
              {totalPieces - totalOwned}
            </span>
            <span className="text-slate-500"> mảnh</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!canEdit) {
                onRequireLogin();
                return;
              }
              setImportError(null);
              setImportOpen(true);
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
          >
            <FileJson className="w-4 h-4" />
            Import JSON từ Web Event
          </button>

          <button
            onClick={handleCopySummary}
            className="flex items-center justify-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors"
          >
            {copiedSummary ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                Đã copy tóm tắt cho Discord!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy tóm tắt dán lên Discord
              </>
            )}
          </button>
        </div>
      </div>

      {/* Chọn 6 bộ tranh */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {PUZZLE_SETS.map((set) => {
          const ownedInSet = set.pieces.filter(
            (p) => (inventory[p.id] ?? 0) >= 1
          ).length;
          const extraInSet = set.pieces.reduce(
            (sum, p) => sum + Math.max(0, (inventory[p.id] ?? 0) - 1),
            0
          );
          const isSelected = set.id === activeSet.id;

          return (
            <button
              key={set.id}
              onClick={() => setSelectedSetId(set.id)}
              className={`group relative flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                isSelected
                  ? "border-indigo-500 bg-indigo-500/15 shadow-md shadow-indigo-950/30"
                  : "border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900"
              }`}
            >
              <span
                className={`text-sm font-semibold line-clamp-1 ${
                  isSelected ? "text-white" : "text-slate-200"
                }`}
              >
                {set.name}
              </span>
              <div className="mt-1.5 flex w-full items-center justify-between text-xs">
                <span
                  className={
                    ownedInSet === set.totalPieces
                      ? "font-semibold text-emerald-400"
                      : "text-slate-400"
                  }
                >
                  {ownedInSet}/{set.totalPieces} ảnh
                </span>
                {extraInSet > 0 && (
                  <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300">
                    +{extraInSet} dư
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Header của bộ tranh đang chọn */}
      <div
        className={`rounded-2xl border border-slate-800 bg-gradient-to-r ${activeSet.gradient} p-4 sm:p-5`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className={`text-xl font-bold ${activeSet.accentColor}`}>
              {activeSet.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Bấm thẻ để đổi nhanh, hoặc <strong>gõ trực tiếp số lượng</strong>{" "}
              vào ô ở giữa (0 = thiếu, 1 = đủ, 2+ = dư).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFillSetOwned}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
              title="Đánh dấu các mảnh đang thiếu thành Đã có (1), giữ nguyên các mảnh đang dư"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Đủ cả bộ (1)
            </button>
            <button
              type="button"
              onClick={handleResetSet}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              title="Đặt toàn bộ mảnh trong bộ này về 0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại (0)
            </button>
          </div>
        </div>

        {/* Lưới mảnh ghép */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {activeSet.pieces.map((piece) => {
            const qty = inventory[piece.id] ?? 0;
            const rarity = RARITY_META[piece.rarity];
            const isMissing = qty === 0;
            const isExtra = qty >= 2;

            return (
              <div
                key={piece.id}
                onClick={() => handleCardClick(piece.id, qty)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleCardClick(piece.id, qty);
                  }
                }}
                className={`relative flex flex-col justify-between rounded-xl border p-3 transition-all cursor-pointer select-none min-h-[124px] ${
                  isMissing
                    ? "border-slate-800 bg-slate-950/70 opacity-75 hover:opacity-100 hover:border-slate-700"
                    : isExtra
                    ? "border-amber-400/60 bg-slate-900/90 shadow-sm shadow-amber-950/30"
                    : "border-emerald-500/40 bg-slate-900/85"
                }`}
              >
                {/* Hàng trên: Rarity + Badge số lượng giống trong game */}
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${rarity.badgeClass}`}
                  >
                    {rarity.label}
                  </span>
                  {qty >= 2 && (
                    <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-slate-950 border border-amber-400/60 px-1.5 text-xs font-bold text-amber-300">
                      {qty}
                    </span>
                  )}
                  {qty === 1 && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>

                {/* Tên mảnh */}
                <div className="my-2 text-center">
                  <p
                    className={`text-sm font-semibold leading-snug ${
                      isMissing ? "text-slate-400" : "text-slate-100"
                    }`}
                  >
                    {piece.name}
                  </p>
                  <p className="text-[11px] mt-0.5 text-slate-400">
                    {isMissing
                      ? "Đang thiếu"
                      : isExtra
                      ? `Dư ${qty - 1} mảnh`
                      : "Đã có"}
                  </p>
                </div>

                {/* Hàng dưới: Stepper - / gõ số trực tiếp / + */}
                <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={(e) => handleStep(e, piece.id, -1, qty)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-30"
                    disabled={qty === 0}
                    aria-label="Giảm số lượng"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={qty}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      if (!canEdit) {
                        onRequireLogin();
                        return;
                      }
                      const raw = parseInt(e.target.value, 10);
                      const val = Number.isNaN(raw)
                        ? 0
                        : Math.max(0, Math.min(99, raw));
                      onUpdateQuantity(piece.id, val);
                    }}
                    aria-label={`Số lượng ${piece.name}`}
                    className={`h-7 w-12 rounded-lg border text-center text-xs font-bold focus:outline-none focus:border-indigo-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      isExtra
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                        : qty === 1
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                        : "border-slate-700 bg-slate-950 text-slate-300"
                    }`}
                  />

                  <button
                    type="button"
                    onClick={(e) => handleStep(e, piece.id, 1, qty)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700"
                    aria-label="Tăng số lượng"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Import JSON từ Web Event VNG */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileJson className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">
                  Import nhanh từ JSON Web Event
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2.5 text-xs text-slate-300">
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                <strong>Lưu ý:</strong> Tính năng đồng bộ tự động (Bookmarklet
                / Dán JSON) chỉ thao tác được trên <strong>trình duyệt máy tính (PC)</strong>. Nếu dùng điện thoại, bạn hãy dùng nút <strong>Đủ cả bộ (1)</strong> và gõ số trực tiếp.
              </p>
              <p className="font-semibold text-slate-100">
                Cách 1 — Bookmarklet 1-click (Không cần F12):
              </p>
              <p className="text-slate-400">
                Kéo nút dưới đây lên <strong>thanh Dấu trang (Bookmarks Bar)</strong>{" "}
                hoặc copy mã để tạo Bookmark. Khi đang ở trang event VNG, chỉ
                cần bấm Bookmark đó là web tự đồng bộ 80 mảnh!
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  ref={bookmarkRef}
                  href="#bookmarklet"
                  onClick={(e) => e.preventDefault()}
                  draggable
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white cursor-grab active:cursor-grabbing hover:bg-indigo-500"
                  title="Kéo nút này lên thanh Bookmarks Bar của trình duyệt"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Đồng bộ Mảnh NTH
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(VNG_BOOKMARKLET_CODE);
                    setCopiedBookmarklet(true);
                    setTimeout(() => setCopiedBookmarklet(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                >
                  {copiedBookmarklet ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Đã copy mã Bookmarklet
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy mã Bookmarklet
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
                <strong>Cách 2 — Dán JSON thủ công:</strong> Copy JSON từ tab
                Network (<code>hoa-quyen</code>) và dán vào ô bên dưới cho nhân
                vật{" "}
                <strong className="text-indigo-300">
                  {activeCharacter?.name ?? "hiện tại"}
                </strong>
                .
              </p>
            </div>

            <textarea
              rows={6}
              value={importJsonText}
              onChange={(e) => {
                setImportJsonText(e.target.value);
                setImportError(null);
              }}
              placeholder='Dán toàn bộ JSON { "data": { "campaignId": "tuyet-da-con-lon", ... } } vào đây...'
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />

            {importError && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {importError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = parseVngEventJson(importJsonText);
                  if (!res.ok) {
                    setImportError(res.error);
                    return;
                  }
                  onBulkUpdate(res.updates);
                  setImportJsonText("");
                  setImportOpen(false);
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Điền tự động 80 mảnh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

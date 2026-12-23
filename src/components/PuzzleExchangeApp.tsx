"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Info, X } from "lucide-react";
import {
  DEMO_CHARACTERS,
  DEMO_INITIAL_MY_INVENTORIES,
  DEMO_ME,
  DEMO_OTHER_INVENTORIES,
  DEMO_PROFILES,
  DEMO_QUICK_LINKS,
} from "@/data/demo";
import { buildInventoryMap, computeTradeMatches } from "@/lib/matching";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  parseVngCompactParam,
  type VngImportResult,
} from "@/lib/vngImport";
import type {
  InventoryRow,
  PlayerCharacter,
  PlayerProfile,
  QuickLinkPublic,
} from "@/lib/types";
import { MyCollectionTab } from "./MyCollectionTab";
import { type MainTab, Navbar } from "./Navbar";
import { QuickLinksTab } from "./QuickLinksTab";
import { TradeMatchTab } from "./TradeMatchTab";

const DEMO_STORAGE_KEY = "nth_event_demo_inventories_v2";

export function PuzzleExchangeApp() {
  const supabaseReady = isSupabaseConfigured();
  const [activeTab, setActiveTab] = useState<MainTab>("collection");

  const [currentUser, setCurrentUser] = useState<PlayerProfile | null>(
    supabaseReady ? null : DEMO_ME
  );
  const [profiles, setProfiles] = useState<PlayerProfile[]>(
    supabaseReady ? [] : DEMO_PROFILES
  );
  const [characters, setCharacters] = useState<PlayerCharacter[]>(
    supabaseReady ? [] : DEMO_CHARACTERS
  );
  const [activeCharacterId, setActiveCharacterId] = useState<string | null>(
    supabaseReady ? null : DEMO_CHARACTERS[0].id
  );
  const [allInventoryRows, setAllInventoryRows] = useState<InventoryRow[]>(
    supabaseReady
      ? []
      : [...DEMO_INITIAL_MY_INVENTORIES, ...DEMO_OTHER_INVENTORIES]
  );
  const [myInventoriesByChar, setMyInventoriesByChar] = useState<
    Record<string, Record<string, number>>
  >(() => {
    if (supabaseReady) return {};
    const map: Record<string, Record<string, number>> = {};
    for (const row of DEMO_INITIAL_MY_INVENTORIES) {
      if (!map[row.character_id]) map[row.character_id] = {};
      map[row.character_id][row.piece_id] = row.quantity;
    }
    return map;
  });

  const [quickLinks, setQuickLinks] = useState<QuickLinkPublic[]>(
    supabaseReady ? [] : DEMO_QUICK_LINKS
  );
  const [demoLinksSecret, setDemoLinksSecret] = useState<Record<string, string>>(
    {
      "demo-link-1": "https://game.example.com/share?piece=phuong-thanh-10&demo=1",
    }
  );

  const [loading, setLoading] = useState(supabaseReady);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingVngImport, setPendingVngImport] =
    useState<VngImportResult | null>(null);
  const [showSetupBanner, setShowSetupBanner] = useState(!supabaseReady);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);

  // Kiểm tra ?vng_import=... từ Bookmarklet
  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get("vng_import");
      if (!raw) return;
      const res = parseVngCompactParam(raw);
      if (res.ok) {
        setPendingVngImport(res);
        window.history.replaceState({}, "", window.location.pathname);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Tải demo inventory từ localStorage nếu ở chế độ Demo
  useEffect(() => {
    if (supabaseReady) return;
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(DEMO_STORAGE_KEY);
        if (raw) {
          setMyInventoriesByChar(JSON.parse(raw));
        }
      } catch {
        // Bỏ qua lỗi parse localStorage
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [supabaseReady]);

  const loadSupabaseData = useCallback(
    async (syncMyInventory = true) => {
      if (!supabaseReady) return;
      const supabase = createClient();

      const [userRes, profilesRes, charsRes, invRes, linksRes] =
        await Promise.all([
          supabase.auth.getUser(),
          supabase.from("profiles").select("*"),
          supabase
            .from("characters")
            .select("*")
            .order("created_at", { ascending: true }),
          supabase.from("user_inventory").select("*"),
          supabase
            .from("quick_links_public")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(50),
        ]);

      const authUser = userRes.data.user;
      const profileList = (profilesRes.data ?? []) as PlayerProfile[];
      let charList = (charsRes.data ?? []) as PlayerCharacter[];
      const invRows = (invRes.data ?? []) as InventoryRow[];

      if (authUser) {
        let me = profileList.find((p) => p.id === authUser.id);
        if (!me) {
          me = {
            id: authUser.id,
            discord_id:
              (authUser.user_metadata?.provider_id as string | undefined) ??
              null,
            username:
              (authUser.user_metadata?.user_name as string | undefined) ??
              (authUser.user_metadata?.name as string | undefined) ??
              "Player",
            display_name:
              (authUser.user_metadata?.full_name as string | undefined) ?? null,
            avatar_url:
              (authUser.user_metadata?.avatar_url as string | undefined) ??
              null,
            updated_at: new Date().toISOString(),
          };
          await supabase.from("profiles").upsert(me, { onConflict: "id" });
        }
        setCurrentUser(me);

        // Nếu tài khoản chưa có nhân vật nào, tự tạo "Nhân vật chính"
        const myChars = charList.filter((c) => c.user_id === authUser.id);
        if (myChars.length === 0) {
          const { data: createdChar } = await supabase
            .from("characters")
            .insert({
              user_id: authUser.id,
              name: "Nhân vật chính",
              is_default: true,
            })
            .select()
            .single();
          if (createdChar) {
            charList = [...charList, createdChar as PlayerCharacter];
          }
        }

        const updatedMyChars = charList.filter(
          (c) => c.user_id === authUser.id
        );
        setActiveCharacterId((prev) => {
          if (prev && updatedMyChars.some((c) => c.id === prev)) return prev;
          return updatedMyChars[0]?.id ?? null;
        });

        if (syncMyInventory) {
          const grouped: Record<string, Record<string, number>> = {};
          for (const c of updatedMyChars) {
            grouped[c.id] = buildInventoryMap(
              invRows.filter((r) => r.character_id === c.id)
            );
          }
          setMyInventoriesByChar(grouped);
        }
      } else {
        setCurrentUser(null);
        setActiveCharacterId(null);
        if (syncMyInventory) {
          setMyInventoriesByChar({});
        }
      }

      setProfiles(profileList);
      setCharacters(charList);
      setAllInventoryRows(invRows);
      setQuickLinks((linksRes.data ?? []) as QuickLinkPublic[]);
      setLoading(false);
    },
    [supabaseReady]
  );

  useEffect(() => {
    if (!supabaseReady) return;
    const timer = setTimeout(() => {
      void loadSupabaseData(true);
    }, 0);

    const supabase = createClient();
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        void loadSupabaseData(true);
      }
    });

    const channel = supabase
      .channel("nth-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "quick_links" },
        () => {
          void loadSupabaseData(false);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_inventory" },
        () => {
          void loadSupabaseData(false);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "characters" },
        () => {
          void loadSupabaseData(false);
        }
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      authListener.subscription.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, [supabaseReady, loadSupabaseData]);

  const myCharacters = useMemo(() => {
    if (!currentUser) return [];
    return characters.filter((c) => c.user_id === currentUser.id);
  }, [characters, currentUser]);

  const effectiveCharId = activeCharacterId ?? myCharacters[0]?.id ?? null;
  const activeInventory = useMemo(() => {
    if (!effectiveCharId) return {};
    return myInventoriesByChar[effectiveCharId] ?? {};
  }, [effectiveCharId, myInventoriesByChar]);

  const handleLoginDiscord = async () => {
    if (!supabaseReady) {
      setAuthPromptOpen(true);
      return;
    }
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  const handleLogout = async () => {
    if (!supabaseReady) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setCurrentUser(null);
    setActiveCharacterId(null);
    setMyInventoriesByChar({});
  };

  const handleCreateCharacter = async (name: string) => {
    if (!currentUser) return;
    if (!supabaseReady) {
      const newChar: PlayerCharacter = {
        id: `demo-char-${Date.now()}`,
        user_id: currentUser.id,
        name,
        is_default: false,
        created_at: new Date().toISOString(),
      };
      setCharacters((prev) => [...prev, newChar]);
      setActiveCharacterId(newChar.id);
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("characters")
      .insert({ user_id: currentUser.id, name, is_default: false })
      .select()
      .single();

    if (error) {
      setSaveError(`Lỗi tạo nhân vật: ${error.message}`);
      return;
    }
    if (data) {
      const created = data as PlayerCharacter;
      setCharacters((prev) => [...prev, created]);
      setActiveCharacterId(created.id);
      setMyInventoriesByChar((prev) => ({ ...prev, [created.id]: {} }));
    }
  };

  const handleRenameCharacter = async (charId: string, name: string) => {
    setCharacters((prev) =>
      prev.map((c) => (c.id === charId ? { ...c, name } : c))
    );
    if (!supabaseReady || !currentUser) return;

    const supabase = createClient();
    const { error } = await supabase
      .from("characters")
      .update({ name })
      .eq("id", charId)
      .eq("user_id", currentUser.id);
    if (error) {
      setSaveError(`Lỗi đổi tên nhân vật: ${error.message}`);
    }
  };

  const handleDeleteCharacter = async (charId: string) => {
    if (myCharacters.length <= 1) return;
    const remaining = myCharacters.filter((c) => c.id !== charId);
    setCharacters((prev) => prev.filter((c) => c.id !== charId));
    if (effectiveCharId === charId) {
      setActiveCharacterId(remaining[0]?.id ?? null);
    }

    if (!supabaseReady || !currentUser) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("characters")
      .delete()
      .eq("id", charId)
      .eq("user_id", currentUser.id);
    if (error) {
      setSaveError(`Lỗi xóa nhân vật: ${error.message}`);
    }
  };

  const handleUpdateQuantity = async (pieceId: string, newQuantity: number) => {
    if (!effectiveCharId) return;

    setMyInventoriesByChar((prev) => {
      const charInv = { ...(prev[effectiveCharId] ?? {}), [pieceId]: newQuantity };
      const next = { ...prev, [effectiveCharId]: charInv };
      if (!supabaseReady) {
        try {
          localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });

    if (!supabaseReady || !currentUser) return;

    const supabase = createClient();
    const { error } = await supabase.from("user_inventory").upsert(
      {
        user_id: currentUser.id,
        character_id: effectiveCharId,
        piece_id: pieceId,
        quantity: newQuantity,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "character_id,piece_id" }
    );

    if (error) {
      setSaveError(`Lỗi lưu dữ liệu: ${error.message}`);
    } else {
      setSaveError(null);
    }
  };

  const handleBulkUpdateQuantities = async (
    updates: Record<string, number>
  ) => {
    if (!effectiveCharId) return;

    setMyInventoriesByChar((prev) => {
      const charInv = { ...(prev[effectiveCharId] ?? {}), ...updates };
      const next = { ...prev, [effectiveCharId]: charInv };
      if (!supabaseReady) {
        try {
          localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });

    if (!supabaseReady || !currentUser) return;

    const now = new Date().toISOString();
    const rows = Object.entries(updates).map(([pieceId, quantity]) => ({
      user_id: currentUser.id,
      character_id: effectiveCharId,
      piece_id: pieceId,
      quantity,
      updated_at: now,
    }));

    const supabase = createClient();
    const { error } = await supabase
      .from("user_inventory")
      .upsert(rows, { onConflict: "character_id,piece_id" });

    if (error) {
      setSaveError(`Lỗi lưu hàng loạt: ${error.message}`);
    } else {
      setSaveError(null);
    }
  };

  const handleCreateQuickLink = async (
    pieceId: string,
    shareUrl: string,
    note: string
  ) => {
    if (!supabaseReady) {
      const id = `demo-link-${Date.now()}`;
      setDemoLinksSecret((prev) => ({ ...prev, [id]: shareUrl }));
      setQuickLinks((prev) => [
        {
          id,
          owner_id: DEMO_ME.id,
          piece_id: pieceId,
          note: note || null,
          status: "available",
          claimed_by: null,
          claimed_at: null,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }

    if (!currentUser) return;
    const supabase = createClient();
    const { error } = await supabase.from("quick_links").insert({
      owner_id: currentUser.id,
      piece_id: pieceId,
      share_url: shareUrl,
      note: note || null,
    });
    if (error) throw new Error(error.message);
    await loadSupabaseData(false);
  };

  const handleClaimQuickLink = async (linkId: string) => {
    if (!supabaseReady) {
      const target = quickLinks.find((l) => l.id === linkId);
      if (!target || target.status !== "available") {
        return { ok: false, error: "Link đã có người nhận trước đó." };
      }
      setQuickLinks((prev) =>
        prev.map((l) =>
          l.id === linkId
            ? {
                ...l,
                status: "claimed",
                claimed_by: DEMO_ME.id,
                claimed_at: new Date().toISOString(),
              }
            : l
        )
      );
      return {
        ok: true,
        share_url:
          demoLinksSecret[linkId] ??
          "https://game.example.com/share?demo=claimed",
      };
    }

    const supabase = createClient();
    const { data, error } = await supabase.rpc("claim_quick_link", {
      target_link_id: linkId,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    await loadSupabaseData(false);
    return data as { ok: boolean; share_url?: string; error?: string };
  };

  const handleReportExpired = async (linkId: string) => {
    if (!supabaseReady) {
      setQuickLinks((prev) =>
        prev.map((l) => (l.id === linkId ? { ...l, status: "expired" } : l))
      );
      return;
    }
    const supabase = createClient();
    await supabase.rpc("report_expired_quick_link", { target_link_id: linkId });
    await loadSupabaseData(false);
  };

  const matches = useMemo(() => {
    if (!currentUser || !effectiveCharId) return [];
    return computeTradeMatches(
      currentUser.id,
      effectiveCharId,
      activeInventory,
      profiles,
      characters,
      allInventoryRows
    );
  }, [
    currentUser,
    effectiveCharId,
    activeInventory,
    profiles,
    characters,
    allInventoryRows,
  ]);

  const availableLinksCount = useMemo(
    () => quickLinks.filter((l) => l.status === "available").length,
    [quickLinks]
  );

  const canEdit = Boolean(currentUser);

  return (
    <div className="min-h-screen bg-[#0f1117] text-slate-100 flex flex-col">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        user={currentUser}
        isDemoMode={!supabaseReady}
        onLoginDiscord={handleLoginDiscord}
        onLogout={handleLogout}
        matchCount={matches.length}
        availableLinksCount={availableLinksCount}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 space-y-5">
        {pendingVngImport && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs sm:text-sm text-emerald-100">
            <div>
              <p className="font-bold text-emerald-300">
                Đã nhận dữ liệu {pendingVngImport.totalMatched} mảnh từ VNG (
                {pendingVngImport.ownedCount} đã có,{" "}
                {pendingVngImport.extraCount} mảnh dư)!
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                {currentUser
                  ? `Bấm "Lưu vào nhân vật" để cập nhật cho [${
                      myCharacters.find((c) => c.id === effectiveCharId)
                        ?.name ?? "Nhân vật hiện tại"
                    }].`
                  : "Hãy đăng nhập Discord trước, sau đó bấm Lưu."}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {myCharacters.length > 1 && (
                <select
                  value={effectiveCharId ?? ""}
                  onChange={(e) => setActiveCharacterId(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  {myCharacters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    void handleLoginDiscord();
                    return;
                  }
                  void handleBulkUpdateQuantities(pendingVngImport.updates);
                  setPendingVngImport(null);
                }}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {currentUser ? "Lưu vào nhân vật này" : "Đăng nhập Discord"}
              </button>
              <button
                type="button"
                onClick={() => setPendingVngImport(null)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {saveError && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <span>{saveError}</span>
            <button
              onClick={() => setSaveError(null)}
              className="rounded p-1 hover:bg-rose-500/20"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {showSetupBanner && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-xs sm:text-sm text-indigo-100">
            <div className="flex items-start gap-2.5">
              <Info className="w-5 h-5 shrink-0 text-indigo-300 mt-0.5" />
              <div>
                <p className="font-semibold text-white">
                  Đang chạy ở Chế độ Demo (dữ liệu mẫu)
                </p>
                <p className="mt-0.5 text-indigo-200/85">
                  Bạn có thể trải nghiệm ngay toàn bộ giao diện 6 bộ tranh,
                  nhiều nhân vật, ghép kèo và phát link.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowSetupBanner(false)}
              className="rounded-lg p-1 text-indigo-300 hover:bg-indigo-500/20"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {supabaseReady && !loading && !currentUser && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[#5865F2]/40 bg-[#5865F2]/10 p-4">
            <div>
              <p className="text-sm font-bold text-white">
                Đăng nhập bằng Discord để lưu kho mảnh ghép & ghép kèo tự động
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                Hỗ trợ quản lý nhiều nhân vật (nhiều acc) trên cùng 1 tài khoản
                Discord.
              </p>
            </div>
            <button
              onClick={handleLoginDiscord}
              className="shrink-0 rounded-xl bg-[#5865F2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4752C4]"
            >
              Đăng nhập Discord ngay
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center text-sm text-slate-400">
            Đang tải dữ liệu sự kiện...
          </div>
        ) : (
          <>
            {activeTab === "collection" && (
              <MyCollectionTab
                characters={myCharacters}
                activeCharacterId={effectiveCharId}
                onSelectCharacter={setActiveCharacterId}
                onCreateCharacter={handleCreateCharacter}
                onRenameCharacter={handleRenameCharacter}
                onDeleteCharacter={handleDeleteCharacter}
                inventory={activeInventory}
                onUpdateQuantity={handleUpdateQuantity}
                onBulkUpdate={handleBulkUpdateQuantities}
                canEdit={canEdit}
                onRequireLogin={handleLoginDiscord}
              />
            )}

            {activeTab === "trade" && (
              <TradeMatchTab
                matches={matches}
                profiles={profiles}
                characters={characters}
                myCharacters={myCharacters}
                activeCharacterId={effectiveCharId}
                onSelectCharacter={setActiveCharacterId}
                allInventoryRows={allInventoryRows}
                currentUserId={currentUser?.id ?? null}
              />
            )}

            {activeTab === "quick-links" && (
              <QuickLinksTab
                quickLinks={quickLinks}
                profiles={profiles}
                currentUserId={currentUser?.id ?? null}
                myInventory={activeInventory}
                canEdit={canEdit}
                onRequireLogin={handleLoginDiscord}
                onCreateLink={handleCreateQuickLink}
                onClaimLink={handleClaimQuickLink}
                onReportExpired={handleReportExpired}
              />
            )}
          </>
        )}
      </main>

      {authPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 space-y-3">
            <h3 className="text-base font-bold text-white">
              Hướng dẫn bật Discord OAuth2 thật
            </h3>
            <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-300">
              <li>
                Tạo project miễn phí trên <strong>Supabase</strong> và chạy file{" "}
                <code>supabase/schema.sql</code> trong SQL Editor.
              </li>
              <li>
                Vào <strong>Discord Developer Portal</strong> → tạo App → OAuth2
                → dán Redirect URL của Supabase vào.
              </li>
              <li>
                Bật provider <strong>Discord</strong> trong Supabase Auth và
                điền Client ID + Secret.
              </li>
              <li>
                Copy <code>.env.local.example</code> thành{" "}
                <code>.env.local</code> rồi điền URL &amp; Anon Key.
              </li>
            </ol>
            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setAuthPromptOpen(false)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

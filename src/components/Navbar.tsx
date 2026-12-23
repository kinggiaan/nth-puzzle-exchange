"use client";

import { Gift, Grid3X3, LogIn, LogOut, Repeat, Sparkles } from "lucide-react";
import type { PlayerProfile } from "@/lib/types";

export type MainTab = "collection" | "trade" | "quick-links";

interface NavbarProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  user: PlayerProfile | null;
  isDemoMode: boolean;
  onLoginDiscord: () => void;
  onLogout: () => void;
  matchCount: number;
  availableLinksCount: number;
}

export function Navbar({
  activeTab,
  onTabChange,
  user,
  isDemoMode,
  onLoginDiscord,
  onLogout,
  matchCount,
  availableLinksCount,
}: NavbarProps) {
  const tabs: {
    id: MainTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: "collection",
      label: "Kho của tôi",
      icon: <Grid3X3 className="w-4 h-4" />,
    },
    {
      id: "trade",
      label: "Tìm & Đổi mảnh",
      icon: <Repeat className="w-4 h-4" />,
      badge: matchCount > 0 ? matchCount : undefined,
    },
    {
      id: "quick-links",
      label: "Phát link nhanh",
      icon: <Gift className="w-4 h-4" />,
      badge: availableLinksCount > 0 ? availableLinksCount : undefined,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0f1117]/90 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-100 leading-tight">
                Đổi Mảnh Tranh Event
              </h1>
              <p className="text-xs text-slate-400">
                6 Bộ Tranh • Kết nối Discord
              </p>
            </div>
          </div>

          <div className="sm:hidden">
            {user ? (
              <button
                onClick={onLogout}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                Thoát
              </button>
            ) : (
              <button
                onClick={onLoginDiscord}
                className="flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#4752C4]"
              >
                <LogIn className="w-3.5 h-3.5" />
                Discord
              </button>
            )}
          </div>
        </div>

        <nav className="flex items-center gap-1.5 rounded-xl bg-slate-900/90 p-1 border border-slate-800">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/70"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[11px] font-semibold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-indigo-500/20 text-indigo-300"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden sm:flex items-center gap-3">
          {isDemoMode && (
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
              Chế độ Demo
            </span>
          )}
          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
                {user.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatar_url}
                    alt={user.username}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#5865F2] text-xs font-bold text-white">
                    {(user.display_name || user.username).charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="text-left">
                  <p className="text-xs font-semibold text-slate-100 leading-none">
                    {user.display_name || user.username}
                  </p>
                  <p className="text-[11px] text-slate-400 leading-tight">
                    @{user.username}
                  </p>
                </div>
              </div>
              {!isDemoMode && (
                <button
                  onClick={onLogout}
                  title="Đăng xuất"
                  className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <button
              onClick={onLoginDiscord}
              className="flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#4752C4] transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Đăng nhập Discord
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

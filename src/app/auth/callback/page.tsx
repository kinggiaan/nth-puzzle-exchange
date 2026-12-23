"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState("Đang hoàn tất đăng nhập Discord...");

  useEffect(() => {
    let active = true;

    async function handleCallback() {
      if (!isSupabaseConfigured()) {
        router.replace("/");
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const errorDesc = params.get("error_description");

      if (errorDesc) {
        if (active) setStatus(`Lỗi đăng nhập: ${errorDesc}`);
        setTimeout(() => router.replace("/?auth_error=1"), 1500);
        return;
      }

      const supabase = createClient();

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (active) setStatus(`Không thể xác thực: ${error.message}`);
          setTimeout(() => router.replace("/?auth_error=1"), 1500);
          return;
        }
      }

      router.replace("/");
    }

    void handleCallback();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-[#0f1117] text-slate-200 flex items-center justify-center p-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-6 py-5 text-center space-y-2">
        <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
        <p className="text-sm font-medium">{status}</p>
      </div>
    </div>
  );
}

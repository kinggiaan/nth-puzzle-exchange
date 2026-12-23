"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState("Đang hoàn tất đăng nhập Discord...");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function handleCallback() {
      if (!isSupabaseConfigured()) {
        router.replace("/");
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const errorDesc = params.get("error_description") || params.get("error");

      if (errorDesc) {
        if (active) {
          setStatus("Đăng nhập Discord không thành công");
          setErrorDetail(errorDesc);
        }
        return;
      }

      const supabase = createClient();

      // createBrowserClient tự động xử lý PKCE code trong URL khi khởi tạo.
      // Kiểm tra session trước để tránh gọi exchangeCodeForSession lần 2 gây lỗi.
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session) {
        router.replace("/");
        return;
      }

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          // Kiểm tra lại 1 lần nữa phòng trường hợp race condition vừa kịp tạo session
          const { data: retrySession } = await supabase.auth.getSession();
          if (retrySession.session) {
            router.replace("/");
            return;
          }
          if (active) {
            setStatus("Không thể xác thực phiên đăng nhập");
            setErrorDetail(error.message);
          }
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
      <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900/80 px-6 py-5 text-center space-y-3">
        {!errorDetail && (
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
        )}
        <p className="text-sm font-medium">{status}</p>
        {errorDetail && (
          <>
            <p className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-2.5 text-xs text-rose-200 break-words">
              {errorDetail}
            </p>
            <button
              onClick={() => router.replace("/")}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Quay lại trang chủ
            </button>
          </>
        )}
      </div>
    </div>
  );
}

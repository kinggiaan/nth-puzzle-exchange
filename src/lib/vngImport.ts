import { PIECE_MAP } from "@/data/puzzles";

const PREFIX_TO_SET: Record<string, string> = {
  pt: "phuong-thanh",
  tlt: "tuyet-lac-thon",
  hpn: "hoi-phong-nguyen",
  vvt: "van-van-tri",
  tsl: "thien-suong-linh",
  dt: "con-lon-dem-tuyet",
};

export interface VngImportResult {
  ok: true;
  updates: Record<string, number>;
  totalMatched: number;
  ownedCount: number;
  extraCount: number;
}

export interface VngImportError {
  ok: false;
  error: string;
}

/**
 * Parse JSON response từ API event Tuyết Dạ Côn Lôn (VNG)
 * Hỗ trợ dán nguyên cục JSON gốc (data.gamifications -> hoa-quyen -> playerState.stamps)
 * hoặc dán riêng mảng stamps.
 */
export function parseVngEventJson(
  rawText: string
): VngImportResult | VngImportError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.trim());
  } catch {
    return {
      ok: false,
      error: "Nội dung không phải JSON hợp lệ. Hãy copy toàn bộ Response từ tab Network.",
    };
  }

  let stamps: unknown[] | null = null;

  if (Array.isArray(parsed)) {
    stamps = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    const dataObj = (obj.data && typeof obj.data === "object"
      ? obj.data
      : obj) as Record<string, unknown>;

    if (Array.isArray(dataObj.gamifications)) {
      const hoaQuyen = dataObj.gamifications.find(
        (g): g is Record<string, unknown> =>
          Boolean(g && typeof g === "object" && (g as Record<string, unknown>).gamificationId === "hoa-quyen")
      );
      const playerState = hoaQuyen?.playerState as Record<string, unknown> | undefined;
      if (playerState && Array.isArray(playerState.stamps)) {
        stamps = playerState.stamps;
      }
    } else if (
      dataObj.playerState &&
      typeof dataObj.playerState === "object" &&
      Array.isArray((dataObj.playerState as Record<string, unknown>).stamps)
    ) {
      stamps = (dataObj.playerState as Record<string, unknown>).stamps as unknown[];
    } else if (Array.isArray(dataObj.stamps)) {
      stamps = dataObj.stamps;
    }
  }

  if (!stamps) {
    return {
      ok: false,
      error:
        "Không tìm thấy dữ liệu 'hoa-quyen -> playerState -> stamps' trong JSON này.",
    };
  }

  const updates: Record<string, number> = {};
  let ownedCount = 0;
  let extraCount = 0;

  for (const item of stamps) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === "string" ? row.id : "";
    const count = typeof row.count === "number" ? row.count : Number(row.count);
    if (!id || Number.isNaN(count)) continue;

    const match = /^([a-z]+)-(\d+)$/i.exec(id);
    if (!match) continue;

    const setId = PREFIX_TO_SET[match[1].toLowerCase()];
    if (!setId) continue;

    const indexNum = parseInt(match[2], 10);
    const pieceId = `${setId}-${indexNum}`;
    if (!PIECE_MAP[pieceId]) continue;

    const safeQty = Math.max(0, Math.min(99, Math.floor(count)));
    updates[pieceId] = safeQty;
    if (safeQty >= 1) ownedCount += 1;
    if (safeQty >= 2) extraCount += safeQty - 1;
  }

  const totalMatched = Object.keys(updates).length;
  if (totalMatched === 0) {
    return {
      ok: false,
      error: "Không khớp được mảnh ghép nào trong JSON.",
    };
  }

  return {
    ok: true,
    updates,
    totalMatched,
    ownedCount,
    extraCount,
  };
}

/**
 * Parse chuỗi compact từ Bookmarklet: "pt-01:0,pt-02:2,..."
 */
export function parseVngCompactParam(
  compact: string
): VngImportResult | VngImportError {
  const updates: Record<string, number> = {};
  let ownedCount = 0;
  let extraCount = 0;

  for (const part of compact.split(",")) {
    const [rawId, rawCount] = part.split(":");
    if (!rawId || rawCount === undefined) continue;
    const match = /^([a-z]+)-(\d+)$/i.exec(rawId.trim());
    if (!match) continue;
    const setId = PREFIX_TO_SET[match[1].toLowerCase()];
    if (!setId) continue;

    const pieceId = `${setId}-${parseInt(match[2], 10)}`;
    if (!PIECE_MAP[pieceId]) continue;

    const qty = Math.max(0, Math.min(99, Math.floor(Number(rawCount) || 0)));
    updates[pieceId] = qty;
    if (qty >= 1) ownedCount += 1;
    if (qty >= 2) extraCount += qty - 1;
  }

  const totalMatched = Object.keys(updates).length;
  if (totalMatched === 0) {
    return { ok: false, error: "Dữ liệu import không hợp lệ." };
  }

  return { ok: true, updates, totalMatched, ownedCount, extraCount };
}

export const VNG_BOOKMARKLET_CODE = `javascript:(async()=>{try{const b="${typeof window !== "undefined" ? window.location.origin : "https://nth-puzzle-exchange.pages.dev"}";const run=async(a)=>{const r=await fetch("https://xbox.vnggames.com/api/v1/campaigns/tuyet-da-con-lon/player?campaignId=tuyet-da-con-lon&gamificationId=hoa-quyen",{headers:{Authorization:a}});const j=await r.json();const st=j?.data?.gamifications?.find(g=>g.gamificationId==="hoa-quyen")?.playerState?.stamps||[];if(!st.length){alert("Không đọc được dữ liệu mảnh ghép từ VNG!");return;}const c=st.filter(x=>x.id!=="tuyet-ngoc").map(x=>x.id+":"+x.count).join(",");window.open(b+"/?vng_import="+encodeURIComponent(c),"_blank");};if(window.__nthAuth){await run(window.__nthAuth);return;}const os=XMLHttpRequest.prototype.setRequestHeader;XMLHttpRequest.prototype.setRequestHeader=function(k,v){if(String(k).toLowerCase()==="authorization"&&String(v).startsWith("Bearer ")&&!window.__nthDone){window.__nthAuth=v;window.__nthDone=1;setTimeout(()=>run(v),200);}return os.apply(this,arguments);};const of=window.fetch;window.fetch=function(u,o){const h=o?.headers;const a=h?.Authorization||h?.authorization||(h?.get?h.get("Authorization"):"");if(a&&String(a).startsWith("Bearer ")&&!window.__nthDone){window.__nthAuth=a;window.__nthDone=1;setTimeout(()=>run(a),200);}return of.apply(this,arguments);};const el=[...document.querySelectorAll("button,a,div,span")].find(e=>e.textContent&&e.textContent.trim()==="Họa Quyển");if(el)el.click();alert("Đã kích hoạt đồng bộ! Bấm OK rồi bấm vào tab 'Họa Quyển' (hoặc bất kỳ nút nào) trên trang event để tự động mở web đổi mảnh.");}catch(e){alert("Lỗi: "+(e?.message||e));}})();`;

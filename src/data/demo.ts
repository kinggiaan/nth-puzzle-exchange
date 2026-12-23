import type { InventoryRow, PlayerProfile, QuickLinkPublic } from "@/lib/types";

export const DEMO_ME: PlayerProfile = {
  id: "demo-me",
  discord_id: "123456789012345678",
  username: "ban_choi_demo",
  display_name: "Bạn (Chế độ Demo)",
  avatar_url: null,
  updated_at: new Date().toISOString(),
};

export const DEMO_PROFILES: PlayerProfile[] = [
  DEMO_ME,
  {
    id: "demo-user-1",
    discord_id: "234567890123456789",
    username: "tieu_bach_99",
    display_name: "Tiểu Bạch",
    avatar_url: null,
    updated_at: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  },
  {
    id: "demo-user-2",
    discord_id: "345678901234567890",
    username: "minh_nguyet",
    display_name: "Minh Nguyệt",
    avatar_url: null,
    updated_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
  },
  {
    id: "demo-user-3",
    discord_id: "456789012345678901",
    username: "con_lon_kiem",
    display_name: "Côn Lôn Kiếm",
    avatar_url: null,
    updated_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
  },
];

export const DEMO_INITIAL_MY_INVENTORY: Record<string, number> = {
  "phuong-thanh-1": 2,
  "phuong-thanh-2": 2,
  "phuong-thanh-3": 1,
  "phuong-thanh-4": 2,
  "phuong-thanh-5": 1,
  "phuong-thanh-6": 2,
  "phuong-thanh-7": 1,
  "phuong-thanh-8": 1,
  "phuong-thanh-9": 1,
  "phuong-thanh-10": 0,

  "tuyet-lac-thon-1": 2,
  "tuyet-lac-thon-2": 1,
  "tuyet-lac-thon-3": 3,
  "tuyet-lac-thon-4": 4,
  "tuyet-lac-thon-5": 1,
  "tuyet-lac-thon-6": 2,
  "tuyet-lac-thon-7": 1,
  "tuyet-lac-thon-8": 2,
  "tuyet-lac-thon-9": 0,
  "tuyet-lac-thon-10": 1,

  "hoi-phong-nguyen-1": 1,
  "hoi-phong-nguyen-2": 2,
  "hoi-phong-nguyen-3": 1,
  "hoi-phong-nguyen-4": 1,
  "hoi-phong-nguyen-5": 3,
  "hoi-phong-nguyen-6": 1,
  "hoi-phong-nguyen-7": 1,
  "hoi-phong-nguyen-8": 1,
  "hoi-phong-nguyen-9": 1,
  "hoi-phong-nguyen-10": 0,
};

export const DEMO_OTHER_INVENTORIES: InventoryRow[] = [
  // Tiểu Bạch dư Phượng Thành 10 & Tuyết Lạc Thôn 9, thiếu Phượng Thành 2 & Tuyết Lạc Thôn 8
  {
    user_id: "demo-user-1",
    piece_id: "phuong-thanh-10",
    quantity: 2,
    updated_at: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  },
  {
    user_id: "demo-user-1",
    piece_id: "tuyet-lac-thon-9",
    quantity: 2,
    updated_at: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  },
  {
    user_id: "demo-user-1",
    piece_id: "phuong-thanh-2",
    quantity: 0,
    updated_at: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  },
  {
    user_id: "demo-user-1",
    piece_id: "tuyet-lac-thon-8",
    quantity: 0,
    updated_at: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  },

  // Minh Nguyệt dư Hồi Phong Nguyên 10, thiếu Hồi Phong Nguyên 5
  {
    user_id: "demo-user-2",
    piece_id: "hoi-phong-nguyen-10",
    quantity: 2,
    updated_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
  },
  {
    user_id: "demo-user-2",
    piece_id: "hoi-phong-nguyen-5",
    quantity: 0,
    updated_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
  },

  // Côn Lôn Kiếm dư Côn Lôn Đêm Tuyết 15, thiếu Phượng Thành 4
  {
    user_id: "demo-user-3",
    piece_id: "con-lon-dem-tuyet-15",
    quantity: 3,
    updated_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
  },
  {
    user_id: "demo-user-3",
    piece_id: "phuong-thanh-4",
    quantity: 0,
    updated_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
  },
];

export const DEMO_QUICK_LINKS: QuickLinkPublic[] = [
  {
    id: "demo-link-1",
    owner_id: "demo-user-1",
    piece_id: "phuong-thanh-10",
    note: "Tặng anh em nào đang thiếu mảnh cuối Phượng Thành",
    status: "available",
    claimed_by: null,
    claimed_at: null,
    created_at: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
  },
  {
    id: "demo-link-2",
    owner_id: "demo-user-2",
    piece_id: "tuyet-lac-thon-4",
    note: "Dư nhiều quá phát bớt",
    status: "claimed",
    claimed_by: "demo-user-3",
    claimed_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    created_at: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
  },
];

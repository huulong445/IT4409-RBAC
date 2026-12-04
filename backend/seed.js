require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Permission = require("./models/Permission");
const Role = require("./models/Role");
const User = require("./models/User");
const PERMISSIONS = [
  ["users:read", "Xem danh sách và chi tiết người dùng"],
  ["users:create", "Tạo người dùng"],
  ["users:update", "Sửa thông tin, khóa/mở khóa người dùng"],
  ["users:delete", "Xóa người dùng"],
  ["roles:read", "Xem role và quyền của role"],
  ["roles:create", "Tạo role"],
  ["roles:update", "Sửa role, thay bộ quyền của role"],
  ["roles:delete", "Xóa role"],
  ["roles:assign", "Gán / gỡ role cho người dùng"],
  ["permissions:read", "Xem danh mục quyền"],
].map(([code, description]) => ({
  code,
  resource: code.split(":")[0],
  action: code.split(":")[1],
  description,
}));
const ROLES = [
  {
    code: "super-admin",
    name: "Quản trị viên tối cao",
    isSystem: true,
    permissions: PERMISSIONS.map((p) => p.code), // Toàn bộ quyền
  },
  {
    code: "user-manager",
    name: "Quản lý người dùng",
    isSystem: true,
    permissions: [
      "users:read",
      "users:create",
      "users:update",
      "roles:read",
      "permissions:read",
    ],
  },
  {
    code: "auditor",
    name: "Kiểm toán viên",
    isSystem: true,
    permissions: [
      "users:read",
      "roles:read",
      "permissions:read",
      "audit-logs:read",
    ],
  },
  {
    code: "member",
    name: "Thành viên",
    isSystem: true,
    permissions: [],
  },
  {
    code: "content-editor",
    name: "Biên tập viên",
    isSystem: false,
    permissions: ["users:read"],
  },
];
// TODO: dữ liệu THẬT theo yêu cầu "Dữ liệu tối thiểu" (mục 1.11)
const USERS = [
  // 1. Bản thân ở vị trí đầu tiên (super-admin)
  {
    email: process.env.SEED_EMAIL || "admin@example.com",
    fullName: process.env.SEED_NAME || "Admin",
    phone: process.env.SEED_PHONE || "+84912345678",
    password: process.env.SEED_PASSWORD || "Admin@2026",
    roles: ["super-admin"],
  },

  {
    email: "gv.admin@hust.edu.vn",
    fullName: "Giang Vien Admin",
    phone: "+84900000001",
    password: "GvAdmin@2026!",
    roles: ["super-admin"],
  },
  {
    email: "gv.manager@hust.edu.vn",
    fullName: "Giang Vien Manager",
    phone: "+84900000002",
    password: "GvManager@2026!",
    roles: ["user-manager"],
  },
  {
    email: "gv.auditor@hust.edu.vn",
    fullName: "Giang Vien Auditor",
    phone: "+84900000003",
    password: "GvAuditor@2026!",
    roles: ["auditor"],
  },
  {
    email: "gv.member@hust.edu.vn",
    fullName: "Giang Vien Member",
    phone: "+84900000004",
    password: "GvMember@2026!",
    roles: ["member"],
  },

  {
    email: "vietpv@sis.hust.edu.vn",
    fullName: "Phạm Văn Việt",
    phone: "+84911111111",
    password: "User@2026!",
    roles: ["user-manager"],
  },
  {
    email: "vinhnh@sis.hust.edu.vn",
    fullName: "Nguyễn Hữu Vinh",
    phone: "+84922222222",
    password: "User@2026!",
    roles: ["auditor"],
  },
  {
    email: "trungdq@sis.hust.edu.vn",
    fullName: "Đoàn Quang Trung",
    phone: "+84933333333",
    password: "User@2026!",
    roles: ["member"],
  },
  {
    email: "thanhnt@sis.hust.edu.vn",
    fullName: "Nguyễn Thế Thành",
    phone: "+84944444444",
    password: "User@2026!",
    roles: ["member", "content-editor"],
  },
];
(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([
    Permission.deleteMany({}),
    Role.deleteMany({}),
    User.deleteMany({}),
  ]);
  await Promise.all([Permission.init(), Role.init(), User.init()]); // tạo unique index;
  await Permission.insertMany(PERMISSIONS);
  const roles = await Role.insertMany(ROLES);
  const roleId = Object.fromEntries(roles.map((r) => [r.code, r._id]));
  for (const u of USERS) {
    await User.create({
      email: u.email,
      fullName: u.fullName,
      phone: u.phone ?? null,
      passwordHash: await bcrypt.hash(u.password, 10),
      roles: u.roles.map((code) => roleId[code]),
    });
  }
  console.log(`Đã tạo ${PERMISSIONS.length} quyền, ${roles.length} role,
${USERS.length} người dùng.`);
  await mongoose.disconnect();
})();

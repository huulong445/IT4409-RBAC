const express = require("express");
const Role = require("../models/Role");
const User = require("../models/User");
const Permission = require("../models/Permission");
const { authenticate, requirePermission } = require("../middleware/auth");
const { missingPermissions } = require("../utils/rbac");
const {
  fail,
  detail,
  notAllowedFields,
  isObjectId,
  parsePaging,
  parseSort,
  escapeRegex,
  pageMeta,
} = require("../utils/http");

const router = express.Router();
router.use(authenticate);

// Số người dùng (chưa bị xóa) đang mang role
const countUsers = (roleId) =>
  User.countDocuments({ roles: roleId, status: { $ne: "deleted" } });

// Format dữ liệu trả về của Role
const roleView = (role, userCount) => ({
  id: role._id,
  code: role.code,
  name: role.name,
  description: role.description ?? null,
  isSystem: Boolean(role.isSystem),
  permissions: role.permissions || [],
  ...(userCount !== undefined ? { userCount } : {}),
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
});

// Kiểm tra mảng mã quyền: đúng kiểu và tồn tại trong danh mục
async function checkPermissionList(perms) {
  if (!Array.isArray(perms) || !perms.every((p) => typeof p === "string")) {
    return {
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Dữ liệu đầu vào không hợp lệ.",
      details: [
        detail(
          "permissions",
          "INVALID_TYPE",
          "permissions phải là mảng mã quyền.",
        ),
      ],
    };
  }
  const uniquePerms = [...new Set(perms)];
  const known = new Set(
    (await Permission.find({ code: { $in: uniquePerms } })).map((p) => p.code),
  );
  const unknown = uniquePerms.filter((p) => !known.has(p));
  if (unknown.length) {
    return {
      status: 400,
      code: "PERMISSION_NOT_FOUND",
      message: "Có quyền không tồn tại trong danh mục.",
      details: unknown.map((p) =>
        detail("permissions", "NOT_FOUND", `Quyền '${p}' không tồn tại.`),
      ),
    };
  }
  return null;
}

// Middleware nạp role theo :roleId
async function loadRole(req, res, next) {
  const { roleId } = req.params;
  const role = isObjectId(roleId) ? await Role.findById(roleId) : null;
  if (!role) return fail(res, 404, "ROLE_NOT_FOUND", "Không tìm thấy vai trò.");
  req.targetRole = role;
  next();
}

// GET /roles
router.get("/", requirePermission("roles:read"), async (req, res) => {
  const q = req.query;
  const details = [];
  const { page, limit } = parsePaging(q, details);
  const sort = parseSort(
    q.sort || "name",
    ["name", "code", "createdAt"],
    details,
  );

  if (q.q !== undefined && String(q.q).trim().length < 2) {
    details.push(
      detail("q", "TOO_SHORT", "Từ khóa tìm kiếm phải có tối thiểu 2 ký tự."),
    );
  }
  if (details.length) {
    return fail(
      res,
      400,
      "INVALID_QUERY_PARAMETER",
      "Tham số truy vấn không hợp lệ.",
      details,
    );
  }

  const filter = {};
  if (q.q) {
    const re = { $regex: escapeRegex(String(q.q).trim()), $options: "i" };
    filter.$or = [{ name: re }, { code: re }];
  }

  const [roles, totalItems] = await Promise.all([
    Role.find(filter)
      .sort({ ...sort, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Role.countDocuments(filter),
  ]);

  const counts = await Promise.all(roles.map((r) => countUsers(r._id)));
  const data = roles.map((r, i) => roleView(r, counts[i]));

  res.json({ data, meta: pageMeta(page, limit, totalItems) });
});

// POST /roles
router.post("/", requirePermission("roles:create"), async (req, res) => {
  const body = req.body || {};
  const details = notAllowedFields(body, [
    "code",
    "name",
    "description",
    "permissions",
  ]);

  if (!body.code || !String(body.code).trim()) {
    details.push(detail("code", "REQUIRED", "Mã vai trò không được để trống."));
  }
  if (!body.name || !String(body.name).trim()) {
    details.push(
      detail("name", "REQUIRED", "Tên vai trò không được để trống."),
    );
  }
  if (details.length) {
    return fail(
      res,
      400,
      "VALIDATION_ERROR",
      "Dữ liệu đầu vào không hợp lệ.",
      details,
    );
  }

  const perms = body.permissions ?? [];
  const permErr = await checkPermissionList(perms);
  if (permErr) {
    return fail(
      res,
      permErr.status,
      permErr.code,
      permErr.message,
      permErr.details,
    );
  }

  const uniquePerms = [...new Set(perms)];
  const missing = missingPermissions(uniquePerms, req.permissions);
  if (missing.length) {
    return fail(
      res,
      403,
      "PRIVILEGE_ESCALATION",
      `Không thể cấp quyền bạn không có: ${missing.join(", ")}.`,
    );
  }

  const normalizedCode = String(body.code).trim().toLowerCase();
  if (await Role.exists({ code: normalizedCode })) {
    return fail(res, 409, "ROLE_CODE_EXISTS", "Mã vai trò đã tồn tại.");
  }

  const role = await Role.create({
    code: normalizedCode,
    name: String(body.name).trim(),
    description: body.description ?? null,
    isSystem: false,
    permissions: uniquePerms,
  });

  res
    .status(201)
    .location(`${req.baseUrl}/${role._id}`)
    .json(roleView(role, 0));
});

// GET /roles/:roleId
router.get(
  "/:roleId",
  requirePermission("roles:read"),
  loadRole,
  async (req, res) => {
    const userCount = await countUsers(req.targetRole._id);
    res.json(roleView(req.targetRole, userCount));
  },
);

// PATCH /roles/:roleId
router.patch(
  "/:roleId",
  requirePermission("roles:update"),
  loadRole,
  async (req, res) => {
    const body = req.body || {};
    const details = notAllowedFields(body, ["name", "description"]);
    if (details.length) {
      return fail(
        res,
        400,
        "VALIDATION_ERROR",
        "Dữ liệu đầu vào không hợp lệ.",
        details,
      );
    }

    const role = req.targetRole;
    for (const k of ["name", "description"]) {
      if (k in body) role[k] = body[k];
    }

    await role.save();
    const userCount = await countUsers(role._id);
    res.json(roleView(role, userCount));
  },
);

// DELETE /roles/:roleId
router.delete(
  "/:roleId",
  requirePermission("roles:delete"),
  loadRole,
  async (req, res) => {
    const role = req.targetRole;
    if (role.isSystem) {
      return fail(
        res,
        409,
        "SYSTEM_ROLE_PROTECTED",
        "Không thể xóa vai trò hệ thống.",
      );
    }

    const inUse = await countUsers(role._id);
    if (inUse > 0) {
      return fail(
        res,
        409,
        "ROLE_IN_USE",
        "Không thể xóa vai trò đang được gán cho người dùng.",
      );
    }

    await role.deleteOne();
    res.status(204).end();
  },
);

// GET /roles/:roleId/permissions
router.get(
  "/:roleId/permissions",
  requirePermission("roles:read"),
  loadRole,
  async (req, res) => {
    const perms = await Permission.find({
      code: { $in: req.targetRole.permissions || [] },
    }).sort({ resource: 1, code: 1 });

    const data = perms.map((p) => ({
      code: p.code,
      resource: p.resource,
      action: p.action,
      description: p.description ?? null,
    }));

    res.json({ data, meta: { totalItems: data.length } });
  },
);

// PUT /roles/:roleId/permissions
router.put(
  "/:roleId/permissions",
  requirePermission("roles:update"),
  loadRole,
  async (req, res) => {
    const role = req.targetRole;
    if (role.isSystem) {
      return fail(
        res,
        409,
        "SYSTEM_ROLE_PROTECTED",
        "Không thể sửa quyền của vai trò hệ thống.",
      );
    }

    const body = req.body || {};
    const details = notAllowedFields(body, ["permissions"]);
    if (details.length) {
      return fail(
        res,
        400,
        "VALIDATION_ERROR",
        "Dữ liệu đầu vào không hợp lệ.",
        details,
      );
    }

    const permErr = await checkPermissionList(body.permissions);
    if (permErr) {
      return fail(
        res,
        permErr.status,
        permErr.code,
        permErr.message,
        permErr.details,
      );
    }

    const oldSet = new Set(role.permissions || []);
    const newPerms = [...new Set(body.permissions)];
    const newSet = new Set(newPerms);

    // Chống leo thang trên phần thay đổi (quyền thêm vào và quyền bị bớt đi)
    const added = newPerms.filter((p) => !oldSet.has(p));
    const removed = [...oldSet].filter((p) => !newSet.has(p));
    const missing = missingPermissions([...added, ...removed], req.permissions);

    if (missing.length) {
      return fail(
        res,
        403,
        "PRIVILEGE_ESCALATION",
        `Không thể thay đổi quyền bạn không có: ${missing.join(", ")}.`,
      );
    }

    role.permissions = newPerms;
    await role.save();
    const userCount = await countUsers(role._id);
    res.json(roleView(role, userCount));
  },
);

module.exports = router;

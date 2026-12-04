function RoleModal({ role, catalog, me, notify, onClose, onSaved }) {
  const isNew = !role;
  const [form, setForm] = useState({
    code: role?.code || "",
    name: role?.name || "",
    description: role?.description || "",
    permissions: role?.permissions || [],
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Nhóm danh mục quyền theo resource: { users: [...], roles: [...], ... }
  const groups = catalog.reduce(
    (acc, p) => ({
      ...acc,
      [p.resource]: [...(acc[p.resource] || []), p],
    }),
    {},
  );

  const togglePerm = (code) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(code)
        ? prev.permissions.filter((c) => c !== code)
        : [...prev.permissions, code],
    }));
  };

  const validate = () => {
    const e = {};
    if (isNew && !form.code.trim()) e.code = "Mã vai trò không được để trống";
    if (!form.name.trim()) e.name = "Tên vai trò không được để trống";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      if (isNew) {
        await api.post("/roles", {
          code: form.code.trim().toLowerCase(),
          name: form.name.trim(),
          description: form.description.trim() || null,
          permissions: form.permissions,
        });
      } else {
        const cleanName = form.name.trim();
        const cleanDesc = form.description.trim() || null;
        const infoChanged =
          cleanName !== role.name || cleanDesc !== (role.description ?? null);

        if (infoChanged) {
          await api.patch(`/roles/${role.id}`, {
            name: cleanName,
            description: cleanDesc,
          });
        }

        const permsChanged =
          form.permissions.length !== role.permissions.length ||
          form.permissions.some((p) => !role.permissions.includes(p));

        if (!role.isSystem && permsChanged) {
          await api.put(`/roles/${role.id}/permissions`, {
            permissions: form.permissions,
          });
        }
      }

      notify(
        "success",
        isNew ? "Tạo vai trò thành công." : "Cập nhật vai trò thành công.",
      );
      onSaved();
    } catch (err) {
      const fieldErrors = {};
      (err.details || []).forEach((d) => {
        if (d.field) fieldErrors[d.field] = d.message;
      });
      if (err.code === "ROLE_CODE_EXISTS") fieldErrors.code = err.message;
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) notify("error", err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h3>{isNew ? "Thêm vai trò mới" : `Sửa vai trò: ${role.name}`}</h3>
        <form onSubmit={handleSubmit}>
          {isNew && (
            <div className="form-group">
              <label>Mã vai trò *</label>
              <input
                type="text"
                placeholder="vd: tro-giang"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
              {errors.code && <div className="error-text">{errors.code}</div>}
            </div>
          )}

          <div className="form-group">
            <label>Tên vai trò *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            {errors.name && <div className="error-text">{errors.name}</div>}
          </div>

          <div className="form-group">
            <label>Mô tả</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>

          {catalog.length > 0 && (
            <div className="form-group">
              <label>
                Danh sách quyền{" "}
                {role?.isSystem && (
                  <span className="muted">(Vai trò hệ thống - chỉ xem)</span>
                )}
              </label>
              <div className="checkbox-list">
                {Object.entries(groups).map(([resource, perms]) => (
                  <div key={resource} style={{ marginBottom: "8px" }}>
                    <div
                      style={{
                        fontWeight: "bold",
                        textTransform: "uppercase",
                        fontSize: "12px",
                      }}
                    >
                      {resource}
                    </div>
                    {perms.map((p) => {
                      const lackPerm = !me.permissions.includes(p.code);
                      return (
                        <label key={p.code} className="check">
                          <input
                            type="checkbox"
                            checked={form.permissions.includes(p.code)}
                            disabled={role?.isSystem || lackPerm}
                            onChange={() => togglePerm(p.code)}
                          />
                          <span>
                            <code>{p.code}</code>
                            {p.description && (
                              <span className="muted"> — {p.description}</span>
                            )}
                            {lackPerm && (
                              <span className="muted">
                                {" "}
                                (bạn không có quyền)
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="modal-actions">
            <button type="button" onClick={onClose} disabled={saving}>
              Hủy
            </button>
            <button type="submit" className="primary" disabled={saving}>
              {saving ? "Đang lưu..." : isNew ? "Tạo mới" : "Lưu thay đổi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

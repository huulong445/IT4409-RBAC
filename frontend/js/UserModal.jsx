const PASSWORD_RE = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const PHONE_RE = /^(\+84|0)\d{9}$/;

function UserModal({ user, roles, me, notify, onClose, onSaved }) {
  const isNew = !user;

  const [form, setForm] = useState({
    email: user?.email || "",
    fullName: user?.fullName || "",
    phone: user?.phone || "",
    password: "",
    roleIds: [],
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const e = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      e.email = "Email không hợp lệ";
    }
    if (form.fullName.trim().length < 2) {
      e.fullName = "Họ tên phải có ít nhất 2 ký tự";
    }
    if (form.phone.trim() && !PHONE_RE.test(form.phone.trim())) {
      e.phone = "Số điện thoại phải gồm 10 chữ số (bắt đầu bằng 0 hoặc +84)";
    }
    if (isNew) {
      if (!form.password) {
        e.password = "Mật khẩu không được để trống";
      } else if (!PASSWORD_RE.test(form.password)) {
        e.password =
          "Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ số và ký tự đặc biệt";
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const toggleRole = (roleId) => {
    setForm((prev) => {
      const exists = prev.roleIds.includes(roleId);
      return {
        ...prev,
        roleIds: exists
          ? prev.roleIds.filter((id) => id !== roleId)
          : [...prev.roleIds, roleId],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const clean = {
      email: form.email.trim().toLowerCase(),
      fullName: form.fullName.trim(),
      phone: form.phone.trim() || null,
    };

    setSubmitting(true);
    try {
      if (isNew) {
        const payload = { ...clean, password: form.password };
        if (form.roleIds.length > 0) payload.roleIds = form.roleIds;
        await api.post("/users", payload);
      } else {
        const changed = Object.fromEntries(
          Object.entries(clean).filter(([k, v]) => v !== (user[k] ?? null)),
        );
        if (Object.keys(changed).length) {
          await api.patch(`/users/${user.id}`, changed);
        }
      }
      notify(
        "success",
        isNew
          ? "Tạo người dùng thành công."
          : "Cập nhật người dùng thành công.",
      );
      onSaved();
    } catch (err) {
      const fieldErrors = {};
      (err.details || []).forEach((d) => {
        if (d.field) fieldErrors[d.field] = d.message;
      });
      if (err.code === "EMAIL_ALREADY_EXISTS") fieldErrors.email = err.message;
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) notify("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const canAssignRoles = isNew && can(me, "roles:assign") && roles.length > 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{isNew ? "Thêm người dùng mới" : "Cập nhật người dùng"}</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email *</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            {errors.email && <div className="error-text">{errors.email}</div>}
          </div>

          <div className="form-group">
            <label>Họ và tên *</label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
            {errors.fullName && (
              <div className="error-text">{errors.fullName}</div>
            )}
          </div>

          <div className="form-group">
            <label>Số điện thoại</label>
            <input
              type="text"
              placeholder="0912345678 hoặc +84912345678"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            {errors.phone && <div className="error-text">{errors.phone}</div>}
          </div>

          {isNew && (
            <div className="form-group">
              <label>Mật khẩu *</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              {errors.password && (
                <div className="error-text">{errors.password}</div>
              )}
            </div>
          )}

          {canAssignRoles && (
            <div className="form-group">
              <label>Vai trò (mặc định: Thành viên nếu bỏ trống)</label>
              <div className="checkbox-list">
                {roles.map((r) => {
                  const hasEscalation = (r.permissions || []).some(
                    (p) => !me.permissions.includes(p),
                  );
                  return (
                    <label key={r.id} className="checkbox-item">
                      <input
                        type="checkbox"
                        disabled={hasEscalation}
                        checked={form.roleIds.includes(r.id)}
                        onChange={() => toggleRole(r.id)}
                      />
                      <span>
                        {r.name}
                        {hasEscalation && " (vượt quyền)"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="modal-actions">
            <button type="button" onClick={onClose} disabled={submitting}>
              Hủy
            </button>
            <button type="submit" className="primary" disabled={submitting}>
              {submitting ? "Đang lưu..." : isNew ? "Tạo mới" : "Lưu thay đổi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

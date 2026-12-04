function RolesPage({ me, notify, reloadMe }) {
  const [roles, setRoles] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [editing, setEditing] = useState(undefined);

  const fetchData = useCallback(async () => {
    try {
      const requests = [api.get("/roles", { params: { limit: 100 } })];
      if (can(me, "permissions:read")) {
        requests.push(api.get("/permissions"));
      }
      const [rolesRes, permsRes] = await Promise.all(requests);
      setRoles(rolesRes.data.data);
      if (permsRes) setCatalog(permsRes.data.data);
    } catch (err) {
      notify("error", err.message);
      if (err.status === 403) reloadMe();
    }
  }, [me, notify, reloadMe]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const deleteRole = async (role) => {
    if (!window.confirm(`Bạn có chắc muốn xóa vai trò "${role.name}"?`)) return;
    try {
      await api.delete(`/roles/${role.id}`);
      notify("success", `Đã xóa vai trò "${role.name}".`);
      fetchData();
      reloadMe();
    } catch (err) {
      notify("error", err.message);
    }
  };

  return (
    <div>
      <div className="toolbar">
        {can(me, "roles:create") && (
          <button className="primary" onClick={() => setEditing(null)}>
            + Thêm vai trò
          </button>
        )}
      </div>

      <table>
        <thead>
          <tr>
            <th>Mã</th>
            <th>Tên (+ mô tả)</th>
            <th>Quyền</th>
            <th>Người dùng</th>
            <th>Loại</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {roles.length === 0 ? (
            <tr>
              <td colSpan="6" style={{ textAlign: "center" }}>
                Không có dữ liệu
              </td>
            </tr>
          ) : (
            roles.map((r) => (
              <tr key={r.id}>
                <td>
                  <code>{r.code}</code>
                </td>
                <td>
                  <div>
                    <b>{r.name}</b>
                  </div>
                  {r.description && (
                    <div className="muted">{r.description}</div>
                  )}
                </td>
                <td>
                  {r.permissions.map((p) => (
                    <span key={p} className="badge">
                      {p}
                    </span>
                  ))}
                </td>
                <td>{r.userCount ?? 0}</td>
                <td>
                  <span className="badge">
                    {r.isSystem ? "Hệ thống" : "Tùy chỉnh"}
                  </span>
                </td>
                <td>
                  {can(me, "roles:update") && (
                    <button onClick={() => setEditing(r)}>Sửa</button>
                  )}
                  {can(me, "roles:delete") && !r.isSystem && (
                    <button className="danger" onClick={() => deleteRole(r)}>
                      Xóa
                    </button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {editing !== undefined && (
        <RoleModal
          role={editing}
          catalog={catalog}
          me={me}
          notify={notify}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            fetchData();
            reloadMe();
          }}
        />
      )}
    </div>
  );
}

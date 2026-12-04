function UserTable({
  users,
  me,
  offset,
  onEdit,
  onAssign,
  onToggleLock,
  onDelete,
}) {
  return (
    <table>
      <thead>
        <tr>
          <th>STT</th>
          <th>Họ tên</th>
          <th>Email</th>
          <th>Vai trò</th>
          <th>Trạng thái</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        {users.length === 0 ? (
          <tr>
            <td colSpan="6" style={{ textAlign: "center" }}>
              Không có dữ liệu
            </td>
          </tr>
        ) : (
          users.map((u, i) => {
            const isSelf = sameId(u.id, me.id);
            return (
              <tr key={u.id}>
                <td>{offset + i + 1}</td>
                <td>
                  {u.fullName}
                  {isSelf && " (bạn)"}
                </td>
                <td>{u.email}</td>
                <td>
                  {u.roles.map((r) => (
                    <span key={r.id} className="badge">
                      {r.name}
                    </span>
                  ))}
                </td>
                <td>
                  <span className={`badge ${u.status}`}>
                    {u.status === "locked" ? "Đã khóa" : "Hoạt động"}
                  </span>
                </td>
                <td>
                  {can(me, "users:update") && (
                    <button onClick={() => onEdit(u)}>Sửa</button>
                  )}
                  {can(me, "roles:assign") && can(me, "roles:read") && (
                    <button onClick={() => onAssign(u)}>Vai trò</button>
                  )}
                  {can(me, "users:update") && (
                    <button disabled={isSelf} onClick={() => onToggleLock(u)}>
                      {u.status === "locked" ? "Mở khóa" : "Khóa"}
                    </button>
                  )}
                  {can(me, "users:delete") && (
                    <button
                      className="danger"
                      disabled={isSelf}
                      onClick={() => onDelete(u)}
                    >
                      Xóa
                    </button>
                  )}
                </td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );
}

function Pagination({ meta, limit, onPageChange, onLimitChange }) {
  const { page = 1, totalPages = 1, totalItems = 0 } = meta;

  return (
    <div className="pagination">
      <div className="muted">
        Trang {page} / {totalPages} (Tổng {totalItems} bản ghi)
      </div>

      <div className="pagination-controls">
        <select
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
        >
          <option value={5}>5 / trang</option>
          <option value={10}>10 / trang</option>
          <option value={20}>20 / trang</option>
        </select>

        <button disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Trước
        </button>
        <button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Sau
        </button>
      </div>
    </div>
  );
}

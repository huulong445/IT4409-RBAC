function MyProfile({ me }) {
  return (
    <div className="card">
      <h3>Hồ sơ của tôi</h3>
      <div className="profile-row">
        <b>Họ và tên:</b> {me.fullName}
      </div>
      <div className="profile-row">
        <b>Email:</b> {me.email}
      </div>
      <div className="profile-row">
        <b>Số điện thoại:</b>{" "}
        {me.phone || <span className="muted">Chưa cập nhật</span>}
      </div>
      <div className="profile-row">
        <b>Vai trò:</b>{" "}
        {me.roles.length ? (
          me.roles.map((r) => (
            <span key={r.id} className="badge">
              {r.name}
            </span>
          ))
        ) : (
          <span className="muted">Không có</span>
        )}
      </div>
      <div className="profile-row">
        <b>Quyền hiệu lực ({me.permissions.length}):</b>
        <div style={{ marginTop: "6px" }}>
          {me.permissions.length ? (
            me.permissions.map((p) => (
              <span key={p} className="badge">
                {p}
              </span>
            ))
          ) : (
            <span className="muted">Không có quyền quản trị</span>
          )}
        </div>
      </div>
    </div>
  );
}

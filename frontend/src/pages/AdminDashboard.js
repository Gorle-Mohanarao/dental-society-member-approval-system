import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api/axios";

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState("");
  const [filter, setFilter] = useState("ALL");

  const fetchUsers = async () => {
    try {
      const { data } = await api.get("/admin/users");
      setUsers(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleLogout = () => { logout(); navigate("/login"); };

  const doAction = async (userId, action) => {
    setActionError("");
    try {
      const { data } = await api.patch(`/admin/users/${userId}/${action}`);
      setUsers((prev) => prev.map((u) => (u.id === data.id ? data : u)));
    } catch (err) {
      setActionError(err.response?.data?.detail || "Action failed");
    }
  };

  const filtered = filter === "ALL" ? users : users.filter((u) => u.status === filter);

  const counts = {
    ALL: users.length,
    PENDING: users.filter((u) => u.status === "PENDING").length,
    APPROVED: users.filter((u) => u.status === "APPROVED").length,
    REJECTED: users.filter((u) => u.status === "REJECTED").length,
  };

  return (
    <div className="dashboard-layout">
      <nav className="navbar">
        <div className="navbar-brand">
          <span className="icon">🦷</span>
          <h1>Dental Society Portal — Admin</h1>
        </div>
        <div className="navbar-right">
          <span>🛡️ {user?.name}</span>
          <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
        </div>
      </nav>

      <div className="dashboard-content">
        {/* Stats row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "1rem", marginBottom: "1.5rem" }}>
          {[["ALL", "#2b6cb0", "👥"], ["PENDING", "#d69e2e", "⏳"], ["APPROVED", "#38a169", "✅"], ["REJECTED", "#e53e3e", "❌"]].map(
            ([key, color, icon]) => (
              <div
                key={key}
                className="card"
                style={{ cursor: "pointer", border: filter === key ? `2px solid ${color}` : "2px solid transparent", marginBottom: 0 }}
                onClick={() => setFilter(key)}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: ".8rem", color: "#718096", fontWeight: 600 }}>{key}</div>
                    <div style={{ fontSize: "2rem", fontWeight: 700, color }}>{counts[key]}</div>
                  </div>
                  <div style={{ fontSize: "2rem" }}>{icon}</div>
                </div>
              </div>
            )
          )}
        </div>

        <div className="card">
          <h2>Registered Members</h2>

          {actionError && <div className="error-msg">{actionError}</div>}

          {loading ? (
            <p>Loading users...</p>
          ) : filtered.length === 0 ? (
            <p style={{ color: "#718096", textAlign: "center", padding: "2rem" }}>No users found.</p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Registered</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u, i) => (
                    <tr key={u.id}>
                      <td>{i + 1}</td>
                      <td>{u.name}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`badge badge-${u.status.toLowerCase()}`}>{u.status}</span>
                      </td>
                      <td>{new Date(u.created_at).toLocaleDateString()}</td>
                      <td>
                        <div className="action-btns">
                          {u.status === "PENDING" && (
                            <>
                              <button className="btn btn-success" style={{ padding: ".3rem .8rem", fontSize: ".82rem" }}
                                onClick={() => doAction(u.id, "approve")}>
                                Approve
                              </button>
                              <button className="btn btn-danger" style={{ padding: ".3rem .8rem", fontSize: ".82rem" }}
                                onClick={() => doAction(u.id, "reject")}>
                                Reject
                              </button>
                            </>
                          )}
                          {u.status === "APPROVED" && (
                            <span style={{ color: "#38a169", fontSize: ".85rem" }}>✅ Approved</span>
                          )}
                          {u.status === "REJECTED" && (
                            <span style={{ color: "#e53e3e", fontSize: ".85rem" }}>❌ Rejected</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

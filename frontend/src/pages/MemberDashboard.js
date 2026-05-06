import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api/axios";

const STATUS_ICON = { PENDING: "⏳", APPROVED: "✅", REJECTED: "❌" };
const STATUS_MSG = {
  PENDING: "Your membership application is under review. The admin will approve or reject your request.",
  APPROVED: "Congratulations! Your membership has been approved. You can now update your name.",
  REJECTED: "Unfortunately, your membership application was rejected. Please contact the admin.",
};

export default function MemberDashboard() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [editName, setEditName] = useState(false);
  const [newName, setNewName] = useState(user?.name || "");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const handleLogout = () => { logout(); navigate("/login"); };

  const handleSaveName = async () => {
    setError(""); setSuccess("");
    setSaving(true);
    try {
      const { data } = await api.patch("/member/me", { name: newName });
      setUser(data);
      setEditName(false);
      setSuccess("Name updated successfully!");
    } catch (err) {
      setError(err.response?.data?.detail || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const status = user?.status || "PENDING";
  const badgeClass = `badge badge-${status.toLowerCase()}`;

  return (
    <div className="dashboard-layout">
      <nav className="navbar">
        <div className="navbar-brand">
          <span className="icon">🦷</span>
          <h1>Dental Society Portal</h1>
        </div>
        <div className="navbar-right">
          <span>👤 {user?.name}</span>
          <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
        </div>
      </nav>

      <div className="dashboard-content">
        <div className="card">
          <h2>Membership Status</h2>
          <div className="status-hero">
            <div className="big-icon">{STATUS_ICON[status]}</div>
            <span className={badgeClass}>{status}</span>
            <h3 style={{ marginTop: "1rem" }}>
              {status === "APPROVED" ? `Welcome, ${user?.name}!` : "Application Status"}
            </h3>
            <p style={{ marginTop: ".5rem" }}>{STATUS_MSG[status]}</p>
          </div>
        </div>

        <div className="card">
          <h2>My Profile</h2>

          {error && <div className="error-msg">{error}</div>}
          {success && <div className="success-msg">{success}</div>}

          <table>
            <tbody>
              <tr>
                <td><strong>Name</strong></td>
                <td>
                  {editName ? (
                    <div className="inline-edit">
                      <input value={newName} onChange={(e) => setNewName(e.target.value)} />
                      <button className="btn btn-success" onClick={handleSaveName} disabled={saving}>
                        {saving ? "Saving..." : "Save"}
                      </button>
                      <button className="btn btn-outline" onClick={() => { setEditName(false); setNewName(user?.name); }}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <span>
                      {user?.name}&nbsp;&nbsp;
                      {status === "APPROVED" && (
                        <button className="btn btn-outline" style={{ padding: ".3rem .7rem", fontSize: ".8rem" }}
                          onClick={() => setEditName(true)}>
                          ✏️ Edit
                        </button>
                      )}
                    </span>
                  )}
                </td>
              </tr>
              <tr>
                <td><strong>Email</strong></td>
                <td>{user?.email}</td>
              </tr>
              <tr>
                <td><strong>Status</strong></td>
                <td><span className={badgeClass}>{status}</span></td>
              </tr>
              <tr>
                <td><strong>Member Since</strong></td>
                <td>{new Date(user?.created_at).toLocaleDateString()}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

import { useState } from "react";
import API from "../api";
import { useNavigate, Link } from "react-router-dom";
import { AlertTriangle, UserPlus } from "lucide-react";
import { AuthScreen, PasswordField, Button, Toast } from "../components/dashboard/DashboardKit";

export default function Register() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const navigate = useNavigate();

  const register = async (e) => {
    e?.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter a username and a password.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await API.post("/auth/register", {
        username,
        password,
      });

      setToast({ msg: "Account created. You can sign in now.", type: "success", id: Date.now() });
      setTimeout(() => navigate("/"), 900);
    } catch (err) {
      setError(err.response?.data?.message || "Could not create the account. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen statement="Create an account to get started.">
      <Toast toast={toast} />
      <div>
        <h1 className="dc-auth-title">Create an account</h1>
        <p className="dc-auth-desc">Choose a username and password.</p>
      </div>

      {error && (
        <div className="dc-alert" role="alert">
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={register} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <label className="dc-field" htmlFor="username">
          <span className="dc-field-label">Username</span>
          <input
            id="username"
            className="dc-input"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>

        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />

        <Button type="submit" variant="primary" className="dc-btn-lg" Icon={UserPlus} loading={loading} disabled={loading} style={{ marginTop: 4 }}>
          {loading ? "Creating account…" : "Create account"}
        </Button>
        <p className="dc-muted" style={{ margin: 0, fontSize: 13, textAlign: "center" }}>
          Already have an account? <Link to="/login" style={{ color: "var(--primary)", fontWeight: 500 }}>Sign in</Link>
        </p>
      </form>
    </AuthScreen>
  );
}

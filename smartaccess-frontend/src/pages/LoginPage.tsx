import { useState, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { notify } from "@/utils/notification";

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      notify.error("Email and password are required");
      return;
    }
    setIsSubmitting(true);
    try {
      await login(email, password);
      navigate("/dashboard", { replace: true });
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Login failed";
      notify.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-page__left">
        <div className="login-page__brand">
          <ShieldCheck size={28} strokeWidth={1.5} />
          <span>SmartAccess</span>
        </div>
        <div className="login-page__tagline">
          <h1>
            Secure access,
            <br />
            from anywhere.
          </h1>
          <p>Manage your door remotely with PIN-based authentication and real-time access logs.</p>
        </div>
        <div className="login-page__dots" aria-hidden="true">
          {Array.from({ length: 25 }).map((_, i) => (
            <span key={i} className="login-page__dot" />
          ))}
        </div>
      </div>

      <div className="login-page__right">
        <div className="login-card">
          <div className="login-card__header">
            <h2>Admin Login</h2>
            <p>Sign in to manage door access</p>
          </div>

          <form onSubmit={handleSubmit} className="login-card__form">
            <div className="form-field">
              <label htmlFor="email" className="form-field__label">
                Email address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
                className="form-field__input"
                placeholder="admin@example.com"
                autoComplete="email"
                autoFocus
              />
            </div>

            <div className="form-field">
              <label htmlFor="password" className="form-field__label">
                Password
              </label>
              <div className="form-field__input-wrap">
                <input
                  id="password"
                  type={passwordVisible ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  className="form-field__input form-field__input--with-icon"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setPasswordVisible((v) => !v)}
                  className="form-field__toggle"
                  tabIndex={-1}
                  aria-label={passwordVisible ? "Hide password" : "Show password"}
                >
                  {passwordVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="btn btn--primary btn--full">
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="spin" /> Signing in...
                </>
              ) : (
                "Sign in"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

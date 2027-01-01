import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, RefreshCw } from 'lucide-react';
import './sign-in.css';

// --- HELPER COMPONENTS (ICONS) ---

const GoogleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s12-5.373 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-2.641-.21-5.236-.611-7.743z" />
    <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
    <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
    <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C42.022 35.026 44 30.038 44 24c0-2.641-.21-5.236-.611-7.743z" />
  </svg>
);

// --- TYPE DEFINITIONS ---

export interface Testimonial {
  avatarSrc: string;
  name: string;
  handle: string;
  text: string;
}

export interface SignInPageProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  heroImageSrc?: string;
  testimonials?: Testimonial[];
  onSignIn?: (event: React.FormEvent<HTMLFormElement>) => void;
  onGoogleSignIn?: () => void;
  onResetPassword?: () => void;
  onCreateAccount?: () => void;
  /** Set false for Google-only SSO workspaces (no email/password form). */
  showPasswordForm?: boolean;
  brand?: React.ReactNode;
  topRight?: React.ReactNode;
  footerNote?: React.ReactNode;
  busy?: boolean;
  busyLabel?: string;
  loading?: boolean;
  loadingLabel?: string;
  errorMessage?: string;
}

// --- SUB-COMPONENTS ---

const GlassInputWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="si-glass-input">{children}</div>
);

const TestimonialCard = ({ testimonial, delay }: { testimonial: Testimonial; delay: string }) => (
  <div className={`animate-testimonial ${delay} si-testimonial-card`}>
    <img src={testimonial.avatarSrc} className="si-testimonial-avatar" alt={testimonial.name} />
    <div>
      <p className="si-testimonial-name">{testimonial.name}</p>
      <p className="si-testimonial-handle">{testimonial.handle}</p>
      <p className="si-testimonial-text">{testimonial.text}</p>
    </div>
  </div>
);

// --- MAIN COMPONENT ---

export const SignInPage: React.FC<SignInPageProps> = ({
  title = <span style={{ fontWeight: 400, letterSpacing: '-0.04em' }}>Welcome</span>,
  description = 'Access your account and continue your journey with us',
  heroImageSrc,
  testimonials = [],
  onSignIn,
  onGoogleSignIn,
  onResetPassword,
  onCreateAccount,
  showPasswordForm = true,
  brand,
  topRight,
  footerNote,
  busy = false,
  busyLabel = 'Connecting…',
  loading = false,
  loadingLabel = 'Checking access…',
  errorMessage,
}) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="si-root">
      {/* Left column: sign-in */}
      <section className="si-left">
        {topRight && <div className="si-top-right">{topRight}</div>}

        <div className="si-inner">
          {brand && <div className="animate-element animate-delay-100 si-brand">{brand}</div>}

          <h1 className="animate-element animate-delay-200 si-title">{title}</h1>
          {description && <p className="animate-element animate-delay-300 si-description">{description}</p>}

          {loading ? (
            <div className="animate-element animate-delay-400 si-loading-row" aria-live="polite">
              <RefreshCw className="si-spin" size={18} aria-hidden="true" />
              <span>{loadingLabel}</span>
            </div>
          ) : (
            <>
              {showPasswordForm && (
                <>
                  <form className="si-form" onSubmit={onSignIn}>
                    <div className="animate-element animate-delay-300">
                      <label className="si-label">Email Address</label>
                      <GlassInputWrapper>
                        <input
                          name="email"
                          type="email"
                          placeholder="Enter your email address"
                          className="si-input"
                        />
                      </GlassInputWrapper>
                    </div>

                    <div className="animate-element animate-delay-400">
                      <label className="si-label">Password</label>
                      <GlassInputWrapper>
                        <div className="si-input-wrap">
                          <input
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Enter your password"
                            className="si-input si-input-password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="si-eye-btn"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                      </GlassInputWrapper>
                    </div>

                    <div className="animate-element animate-delay-500 si-row-between">
                      <label className="si-remember">
                        <input type="checkbox" name="rememberMe" />
                        <span>Keep me signed in</span>
                      </label>
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          onResetPassword?.();
                        }}
                        className="si-link"
                      >
                        Reset password
                      </a>
                    </div>

                    <button type="submit" className="animate-element animate-delay-600 si-submit-btn">
                      Sign In
                    </button>
                  </form>

                  <div className="animate-element animate-delay-700 si-divider">
                    <span className="si-divider-line" />
                    <span className="si-divider-text">Or continue with</span>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={busy}
                className="animate-element animate-delay-400 si-google-btn"
              >
                {busy ? <RefreshCw className="si-spin" size={18} aria-hidden="true" /> : <GoogleIcon />}
                <span>{busy ? busyLabel : 'Continue with Google'}</span>
              </button>

              {errorMessage && (
                <p className="animate-element animate-delay-100 si-error" role="alert">
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>{errorMessage}</span>
                </p>
              )}

              {showPasswordForm && onCreateAccount && (
                <p className="animate-element animate-delay-900 si-footer-note" style={{ textAlign: 'center' }}>
                  New to our platform?{' '}
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      onCreateAccount();
                    }}
                    className="si-link"
                  >
                    Create Account
                  </a>
                </p>
              )}
            </>
          )}

          {footerNote && <p className="animate-element animate-delay-500 si-footer-note">{footerNote}</p>}
        </div>
      </section>

      {/* Right column: hero image + optional testimonials */}
      {heroImageSrc && (
        <section className="si-right" aria-hidden={testimonials.length === 0}>
          <div
            className="animate-slide-right animate-delay-300 si-hero-image"
            style={{ backgroundImage: `url(${heroImageSrc})` }}
          />
          {testimonials.length > 0 && (
            <div className="si-testimonials">
              <TestimonialCard testimonial={testimonials[0]} delay="animate-delay-1000" />
              {testimonials[1] && (
                <div className="si-testimonial-xl">
                  <TestimonialCard testimonial={testimonials[1]} delay="animate-delay-1200" />
                </div>
              )}
              {testimonials[2] && (
                <div className="si-testimonial-2xl">
                  <TestimonialCard testimonial={testimonials[2]} delay="animate-delay-1400" />
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default SignInPage;

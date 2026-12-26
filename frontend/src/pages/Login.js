import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import AuthInput from '../components/AuthInput';
import PasswordInput from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { AuthApiError } from '../services/authService';
import { isValidEmail } from '../utils/validation';

import {
  getAccountType,
  getAuthEntryPath,
  getAuthReturnPath
} from '../routing/accountType';

import './Auth.css';

function validateEmail(email) {
  const value = email.trim();

  if (!value) {
    return 'Please enter your email address.';
  }

  if (value.length > 254 || !isValidEmail(value)) {
    return 'Please enter a valid email address.';
  }

  return '';
}

function validatePassword(password) {
  if (!password) {
    return 'Please enter your password.';
  }

  if (password.length > 128) {
    return 'Password must not exceed 128 characters.';
  }

  return '';
}

function validateLogin(email, password) {
  const errors = {
    email: validateEmail(email),
    password: validatePassword(password)
  };

  return Object.fromEntries(
    Object.entries(errors).filter(
      ([, message]) => Boolean(message)
    )
  );
}

function getServerErrors(error) {
  const errors = {};

  for (const field of ['email', 'password']) {
    const messages = error.errors?.[field];

    if (Array.isArray(messages) && messages.length > 0) {
      errors[field] = messages[0];
    }
  }

  return errors;
}

function getSubmitButtonText(isSubmitting, isLoggedIn) {
  if (isSubmitting) {
    return 'Signing in...';
  }

  if (isLoggedIn) {
    return 'Signed in';
  }

  return 'Sign in';
}

function Login() {
  const location = useLocation();

  const {
    user,
    login,
    isLoading,
    isAuthenticated
  } = useAuth();

  const accountType = getAccountType(location);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submissionLock = useRef(false);

  function handleLoginError(error) {
    if (error instanceof AuthApiError) {
      setErrors(getServerErrors(error));
      setMessage(error.message);
    } else {
      setMessage('Something went wrong. Please try again.');
    }

    setMessageType('error');
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (
      submissionLock.current ||
      isLoading ||
      isAuthenticated
    ) {
      return;
    }

    const validationErrors = validateLogin(email, password);

    setErrors(validationErrors);
    setMessage('');
    setMessageType('');

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    submissionLock.current = true;
    setIsSubmitting(true);

    try {
      await login({ email, password, accountType });

      setMessage('You have signed in successfully.');
      setMessageType('success');
      setPassword('');
    } catch (error) {
      handleLoginError(error);
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  }

  const fieldsDisabled =
    isSubmitting || isLoading || isAuthenticated;

  return (
    <main className="auth-page">
      <div className="auth-container">
        <aside className="auth-visual">
          <Link to="/" className="auth-brand">
            Gather<span>.</span>
          </Link>

          <div
            className="auth-arch auth-arch-outer"
            aria-hidden="true"
          ></div>

          <div
            className="auth-arch auth-arch-inner"
            aria-hidden="true"
          ></div>

          <div className="auth-visual-content">
            <h2>
              Every occasion.
              <br />
              Every memory.
            </h2>

            <p>Your next celebration starts here.</p>
          </div>
        </aside>

        <section className="auth-form-panel">
          <Link to="/" className="auth-back-link">
            <span aria-hidden="true">&lsaquo;</span> Back to home
          </Link>

          <div className="auth-form-content">
            <div className="auth-heading">
              <h1>{accountType === 'admin' ? 'Administrator login' : accountType === 'provider' ? 'Gather Partners login' : 'Welcome back'}</h1>

              <p>
                {accountType === 'provider'
                  ? 'Sign in to continue to your provider account.'
                  : accountType === 'admin' ? 'Sign in to manage Gather.' : 'Sign in to continue planning.'}
              </p>
            </div>

            <form
              className="auth-form"
              onSubmit={handleSubmit}
              aria-busy={isSubmitting || isLoading}
              noValidate
            >
              <AuthInput
                id="login-email"
                label="Email address"
                name="email"
                type="email"
                placeholder="Enter your email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                error={errors.email}
                disabled={fieldsDisabled}
              />

              <PasswordInput
                id="login-password"
                label="Password"
                name="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={errors.password}
                disabled={fieldsDisabled}
              />

              <button
                type="submit"
                className="auth-submit"
                disabled={fieldsDisabled}
              >
                {isLoading && !isSubmitting
                  ? 'Checking session...'
                  : getSubmitButtonText(
                      isSubmitting,
                      isAuthenticated
                    )}
              </button>

              <output
                className={
                  messageType
                    ? 'auth-message auth-message--' + messageType
                    : 'auth-message'
                }
                aria-live="polite"
              >
                {message}
              </output>
            </form>

            {isAuthenticated ? (
              <Link
                to={getAuthReturnPath(location, user)}
                className="auth-success-link"
              >
                Continue to Gather
              </Link>
            ) : accountType !== 'admin' ? (
              <p className="auth-switch">
                New to Gather?{' '}
                <Link
                  to={getAuthEntryPath('/register', location)}
                  state={location.state}
                >
                  Create an account
                </Link>
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}

export default Login;
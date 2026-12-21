import { useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useSearchParams
} from 'react-router-dom';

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
import './AccountTypeSelection.css';

function validateName(value, label) {
  const name = value.trim();

  if (!name) {
    return `${label} is required.`;
  }

  if (name.length > 100) {
    return `${label} must not exceed 100 characters.`;
  }

  return '';
}

function validateEmail(value) {
  const email = value.trim();

  if (!email) {
    return 'Please enter your email address.';
  }

  if (email.length > 254) {
    return 'Email address must not exceed 254 characters.';
  }

  if (!isValidEmail(email)) {
    return 'Please enter a valid email address.';
  }

  return '';
}

function validatePassword(password) {
  if (!password) {
    return 'Please enter your password.';
  }

  if (password.length < 8) {
    return 'Password must contain at least 8 characters.';
  }

  if (password.length > 128) {
    return 'Password must not exceed 128 characters.';
  }

  return '';
}

function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) {
    return 'Please confirm your password.';
  }

  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }

  return '';
}

function validateRegistration(values) {
  const errors = {
    firstName: validateName(values.firstName, 'First name'),
    lastName: validateName(values.lastName, 'Last name'),
    email: validateEmail(values.email),
    password: validatePassword(values.password),
    confirmPassword: validateConfirmPassword(
      values.password,
      values.confirmPassword
    )
  };

  return Object.fromEntries(
    Object.entries(errors).filter(
      ([, message]) => Boolean(message)
    )
  );
}

function getServerErrors(error) {
  const errors = {};

  ['firstName', 'lastName', 'email', 'password'].forEach(
    (field) => {
      const messages = error.errors?.[field];

      if (Array.isArray(messages) && messages.length > 0) {
        errors[field] = messages[0];
      }
    }
  );

  if (error.status === 409) {
    errors.email = errors.email || error.message;
  }

  return errors;
}

function getSubmitButtonText(
  isSubmitting,
  isAuthenticated,
  isLoading,
  requiresVerification,
  accountType
) {
  if (isSubmitting) {
    return 'Creating account...';
  }

  if (isAuthenticated) {
    return 'Account created';
  }

  if (isLoading) {
    return 'Checking session...';
  }

  if (requiresVerification) {
    return 'Verify session';
  }

  return accountType === 'provider'
    ? 'Continue to application'
    : 'Create account';
}

function Register() {
  const location = useLocation();

  const [, setSearchParams] = useSearchParams();

  const {
    user,
    register,
    restoreSession,
    status,
    errorSource,
    isLoading,
    isAuthenticated
  } = useAuth();

  const accountType = getAccountType(location);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submissionLock = useRef(false);

  const requiresVerification =
    status === 'error' && errorSource === 'register';

  const fieldsDisabled =
    isSubmitting || isLoading || isAuthenticated;

  function handleAccountTypeChange(event) {
    if (
      fieldsDisabled ||
      requiresVerification ||
      submissionLock.current
    ) {
      return;
    }

    const selectedType = event.target.value;

    if (
      selectedType !== 'customer' &&
      selectedType !== 'provider'
    ) {
      return;
    }

    const params = new URLSearchParams(location.search);

    params.set('accountType', selectedType);

    setSearchParams(params, {
      replace: true,
      state: location.state
    });
  }

  function handleRegistrationError(error) {
    if (error instanceof AuthApiError) {
      setErrors(getServerErrors(error));
      setMessage(error.message);
    } else {
      setMessage(
        'Something went wrong. Please try again.'
      );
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

    if (requiresVerification) {
      submissionLock.current = true;

      try {
        await restoreSession();
      } finally {
        submissionLock.current = false;
      }

      return;
    }

    const validationErrors = validateRegistration({
      firstName,
      lastName,
      email,
      password,
      confirmPassword
    });

    setErrors(validationErrors);
    setMessage('');
    setMessageType('');

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    submissionLock.current = true;
    setIsSubmitting(true);

    try {
      await register({
        firstName,
        lastName,
        email,
        password
      });

      setPassword('');
      setConfirmPassword('');
      setMessage('Your account has been created successfully.');
      setMessageType('success');
    } catch (error) {
      handleRegistrationError(error);
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  }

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
          />

          <div
            className="auth-arch auth-arch-inner"
            aria-hidden="true"
          />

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
            <span aria-hidden="true">&lsaquo;</span>{' '}
            Back to home
          </Link>

          <div className="auth-form-content">
            <div className="auth-heading">
              <h1>Create an account</h1>

              <p>
                {accountType === 'provider'
                  ? 'Join Gather and offer your venues or services.'
                  : 'Start planning your unforgettable moments.'}
              </p>
            </div>

            <form
              className="auth-form"
              onSubmit={handleSubmit}
              aria-busy={isSubmitting || isLoading}
              noValidate
            >
              <fieldset
                className="auth-account-types"
                disabled={fieldsDisabled || requiresVerification}
              >
                <legend>Account type</legend>

                <div className="auth-account-type-options">
                  <div
                    className="auth-account-type-option"
                    data-selected={accountType === 'customer'}
                  >
                    <input
                      id="register-customer-account"
                      type="radio"
                      name="accountType"
                      value="customer"
                      checked={accountType === 'customer'}
                      onChange={handleAccountTypeChange}
                      aria-describedby="register-customer-description"
                    />

                    <div className="auth-account-type-content">
                      <label
                        htmlFor="register-customer-account"
                        className="auth-account-type-label"
                      >
                        Customer account
                      </label>

                      <small id="register-customer-description">
                        Plan events and book services.
                      </small>
                    </div>
                  </div>

                  <div
                    className="auth-account-type-option"
                    data-selected={accountType === 'provider'}
                  >
                    <input
                      id="register-provider-account"
                      type="radio"
                      name="accountType"
                      value="provider"
                      checked={accountType === 'provider'}
                      onChange={handleAccountTypeChange}
                      aria-describedby="register-provider-description"
                    />

                    <div className="auth-account-type-content">
                      <label
                        htmlFor="register-provider-account"
                        className="auth-account-type-label"
                      >
                        Provider account
                      </label>

                      <small id="register-provider-description">
                        Offer venues and services.
                      </small>
                    </div>
                  </div>
                </div>

                {accountType === 'provider' && (
                  <p className="auth-account-type-help">
                    Create your sign-in details first.
                    You will then continue to the provider
                    application for approval.
                  </p>
                )}
              </fieldset>

              <AuthInput
                id="register-first-name"
                label="First name"
                name="firstName"
                type="text"
                placeholder="Enter your first name"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                error={errors.firstName}
                disabled={fieldsDisabled}
              />

              <AuthInput
                id="register-last-name"
                label="Last name"
                name="lastName"
                type="text"
                placeholder="Enter your last name"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                error={errors.lastName}
                disabled={fieldsDisabled}
              />

              <AuthInput
                id="register-email"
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
                id="register-password"
                label="Password"
                name="password"
                placeholder="Create your password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={errors.password}
                disabled={fieldsDisabled}
              />

              <PasswordInput
                id="register-confirm-password"
                label="Confirm password"
                name="confirmPassword"
                placeholder="Confirm your password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                error={errors.confirmPassword}
                disabled={fieldsDisabled}
              />

              <button
                type="submit"
                className="auth-submit"
                disabled={fieldsDisabled}
              >
                {getSubmitButtonText(
                  isSubmitting,
                  isAuthenticated,
                  isLoading,
                  requiresVerification,
                  accountType
                )}
              </button>

              {message && (
                <p
                  className={`auth-message auth-message--${messageType}`}
                  aria-live="polite"
                >
                  {message}
                </p>
              )}

              {requiresVerification && (
                <p className="auth-message" aria-live="polite">
                  Please verify your session before submitting
                  your registration again.
                </p>
              )}

              {isAuthenticated && (
                <Link
                  to={getAuthReturnPath(location, user)}
                  className="auth-submit"
                >
                  Continue to Gather
                </Link>
              )}
            </form>

            {!isAuthenticated && (
              <p className="auth-switch">
                Already have an account?{' '}
                <Link
                  to={getAuthEntryPath('/login', location)}
                  state={location.state}
                >
                  Sign in
                </Link>
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

export default Register;
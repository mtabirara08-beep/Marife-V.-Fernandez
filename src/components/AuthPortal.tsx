import React, { useState } from 'react';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import { UserProfile, UserRole } from '../types';
import { ROLE_CLASSIFICATIONS } from '../data/mockData';

interface AuthPortalProps {
  onAuthenticated: (profile: UserProfile) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  onAuthenticated,
  darkMode,
  onToggleDarkMode,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [selectedRole, setSelectedRole] = useState<UserRole>('resident');
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [purok, setPurok] = useState<string>('Purok 6');
  const [pendingGoogleUser, setPendingGoogleUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const getBadgeForRole = (role: UserRole): string | undefined => {
    if (role === 'resident') return undefined;
    return ROLE_CLASSIFICATIONS[role].defaultProfile.badgeNumber;
  };

  const getDefaultStationForRole = (role: UserRole): string => {
    if (role === 'resident') return purok;
    return ROLE_CLASSIFICATIONS[role].defaultProfile.purok || 'Barangay Hall Center';
  };

  const formatAuthError = (err: unknown): string => {
    const message = err instanceof Error ? err.message : 'Authentication failed.';
    if (message.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not yet enabled in Firebase Console. Enable it in Firebase Console > Authentication > Sign-in method > Email/Password, or use Continue with Google below.';
    }
    if (message.includes('auth/invalid-credential') || message.includes('auth/wrong-password') || message.includes('auth/user-not-found')) {
      return 'Invalid email or password. Please check your credentials or sign up for a new account.';
    }
    if (message.includes('auth/email-already-in-use')) {
      return 'This email is already registered. Please switch to Sign In.';
    }
    if (message.includes('auth/weak-password')) {
      return 'Password must be at least 6 characters long.';
    }
    if (message.includes('auth/popup-closed-by-user')) {
      return 'Google sign-in popup was closed before completing authentication.';
    }
    if (message.includes('auth/popup-blocked')) {
      return 'Popup was blocked by your browser. Please allow popups for this site and try again.';
    }
    return message;
  };

  const saveAuditAuth = async (
    uid: string,
    actor: string,
    roleLabel: string,
    action: string,
    details: string
  ) => {
    const logId = `AUD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    try {
      await setDoc(doc(db, 'audit_logs', logId), {
        id: logId,
        actorUid: uid,
        actor: actor.slice(0, 120),
        role: roleLabel.slice(0, 80),
        action,
        details: details.slice(0, 500),
        category: 'auth',
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking audit log
    }
  };

  const loadExistingOrCompleteProfile = async (user: User, preferredMethod: 'GOOGLE' | 'EMAIL') => {
    const userEmail = (user.email || '').toLowerCase();

    let userSnap;
    try {
      userSnap = await getDoc(doc(db, 'users', user.uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }

    if (userSnap && userSnap.exists()) {
      const data = userSnap.data();
      const profile: UserProfile = {
        uid: data.uid,
        name: data.name,
        email: data.email,
        role: data.role as UserRole,
        purok: data.purok,
        badgeNumber: data.badgeNumber,
        photoURL: data.photoURL || user.photoURL || undefined,
      };
      await saveAuditAuth(
        user.uid,
        profile.name,
        ROLE_CLASSIFICATIONS[profile.role].accountLabel,
        `${preferredMethod}_SIGNIN`,
        `Signed in via ${preferredMethod} (${profile.email}) into ${ROLE_CLASSIFICATIONS[profile.role].dashboardTitle}`
      );
      onAuthenticated(profile);
      return;
    }

    // First-time user missing Firestore profile: route to registration completion
    let preAssignedRole: UserRole = 'resident';
    if (user.emailVerified) {
      try {
        const assignSnap = await getDoc(doc(db, 'role_assignments', userEmail));
        if (assignSnap.exists()) {
          preAssignedRole = assignSnap.data().role as UserRole;
        }
      } catch {
        preAssignedRole = 'resident';
      }
    }

    setPendingGoogleUser(user);
    setFullName(user.displayName || userEmail.split('@')[0] || 'Sto. Niño User');
    setEmail(userEmail);
    setSelectedRole(user.emailVerified && userEmail === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : preAssignedRole);
    setMode('signup');
  };

  const completeRegistration = async (
    user: User,
    targetRole: UserRole,
    providerLabel: 'GOOGLE' | 'EMAIL'
  ) => {
    const userEmail = (user.email || email || '').toLowerCase();
    const isBootstrappedAdmin = user.emailVerified && userEmail === BOOTSTRAPPED_ADMIN_EMAIL;

    let hasPreAssignment = false;
    if (targetRole !== 'resident' && !isBootstrappedAdmin) {
      if (user.emailVerified) {
        try {
          const assignSnap = await getDoc(doc(db, 'role_assignments', userEmail));
          if (assignSnap.exists() && assignSnap.data().role === targetRole) {
            hasPreAssignment = true;
          }
        } catch {
          hasPreAssignment = false;
        }
      }

      if (!hasPreAssignment) {
        setErrorMsg(
          `${userEmail} is not pre-authorized for ${ROLE_CLASSIFICATIONS[targetRole].accountLabel}. Residents can register immediately, or ask your System Admin to authorize your verified email in the Role Registry.`
        );
        setLoading(false);
        return;
      }
    }

    const finalName = (
      fullName.trim() ||
      user.displayName ||
      userEmail.split('@')[0] ||
      'Sto. Niño User'
    ).slice(0, 120);
    const finalPurok = getDefaultStationForRole(targetRole);
    const badgeNumber = getBadgeForRole(targetRole);

    let existingSnap;
    try {
      existingSnap = await getDoc(doc(db, 'users', user.uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }

    const profilePayload: Record<string, unknown> = {
      uid: user.uid,
      name: finalName,
      email: userEmail,
      role: targetRole,
      purok: finalPurok,
      updatedAt: serverTimestamp(),
    };
    if (badgeNumber) {
      profilePayload.badgeNumber = badgeNumber;
    }
    if (user.photoURL) {
      profilePayload.photoURL = user.photoURL.slice(0, 500);
    }

    try {
      if (existingSnap && existingSnap.exists()) {
        await updateDoc(doc(db, 'users', user.uid), profilePayload);
      } else {
        await setDoc(doc(db, 'users', user.uid), {
          ...profilePayload,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }

    const finalProfile: UserProfile = {
      uid: user.uid,
      name: finalName,
      email: userEmail,
      role: targetRole,
      purok: finalPurok,
      badgeNumber,
      photoURL: user.photoURL || undefined,
    };

    await saveAuditAuth(
      user.uid,
      finalName,
      ROLE_CLASSIFICATIONS[targetRole].accountLabel,
      `${providerLabel}_SIGNUP`,
      `Registered account (${userEmail}) via ${providerLabel} as ${ROLE_CLASSIFICATIONS[targetRole].accountLabel}`
    );

    setPendingGoogleUser(null);
    onAuthenticated(finalProfile);
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await loadExistingOrCompleteProfile(cred.user, 'EMAIL');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleContinueWithGoogle = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (mode === 'signup') {
        await completeRegistration(result.user, selectedRole, 'GOOGLE');
      } else {
        await loadExistingOrCompleteProfile(result.user, 'GOOGLE');
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (pendingGoogleUser) {
        await completeRegistration(pendingGoogleUser, selectedRole, 'GOOGLE');
        return;
      }

      if (!fullName.trim()) {
        setErrorMsg('Please enter your full name.');
        setLoading(false);
        return;
      }

      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking verification email trigger
      }
      await completeRegistration(cred.user, selectedRole, 'EMAIL');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const googleButtonIcon = (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );

  return (
    <div className="min-h-screen w-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center p-3 sm:p-5 overflow-x-hidden">
      <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Branding & Role Access Notice */}
        <div className="md:col-span-5 bg-gradient-to-br from-sky-900 via-slate-900 to-indigo-950 text-white p-5 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500 text-white font-bold text-sm shadow">
                  LN
                </div>
                <div>
                  <h1 className="text-base font-bold leading-tight">LigtasNet</h1>
                  <p className="text-[11px] text-sky-300">Sto. Niño, Virac, Catanduanes</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
                title="Toggle Light / Dark Mode"
              >
                {darkMode ? '☀' : '☾'}
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                Community Flood Warning &amp; BDRRMC Portal
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Real-time ultrasonic river telemetry, Mamdani Fuzzy Inference hazard analysis, and strict role-isolated emergency response.
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs border-t border-white/15 pt-4">
            <div className="text-[10px] uppercase tracking-wider text-sky-300 font-bold">
              Strict Role-Isolated Dashboards
            </div>
            <div className="grid grid-cols-1 gap-1.5 text-[11px] text-slate-200">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span><strong>Resident</strong> — Resident Dashboard only</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0" />
                <span><strong>BDRRMC Duty Officer</strong> — BDRRMC Console only</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                <span><strong>Authorized Approver</strong> — Warning Gate only</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shrink-0" />
                <span><strong>System Admin</strong> — Admin &amp; SMS Console only</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="md:col-span-7 p-5 sm:p-7 flex flex-col justify-center space-y-4">
          {/* Sign In / Sign Up Tabs */}
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setPendingGoogleUser(null);
                setErrorMsg('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${
                mode === 'signin'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              Sign Up
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {mode === 'signin' ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Sign in to your account
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter your email and password or continue with Google.
                </p>
              </div>

              <form onSubmit={handleEmailSignIn} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs uppercase tracking-wider shadow transition disabled:opacity-60"
                >
                  {loading ? 'Signing In...' : 'Sign In with Email & Password'}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                <span className="mx-3 text-[11px] uppercase text-slate-400 font-semibold">or</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleContinueWithGoogle}
                className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 py-2.5 px-4 text-xs font-semibold text-slate-800 dark:text-white shadow-sm transition disabled:opacity-60"
              >
                {googleButtonIcon}
                Continue with Google
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {pendingGoogleUser ? 'Complete Your Registration' : 'Create your LigtasNet account'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pendingGoogleUser
                    ? `Signed in as ${pendingGoogleUser.email}. Confirm your role and barangay zone.`
                    : 'Fill up the form below or continue with Google.'}
                </p>
              </div>

              <form onSubmit={handleEmailSignUp} className="space-y-3">
                {/* Role Classification Selector */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Account Role (Strict Access Lock)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(ROLE_CLASSIFICATIONS) as UserRole[]).map((roleKey) => {
                      const item = ROLE_CLASSIFICATIONS[roleKey];
                      const isSelected = selectedRole === roleKey;
                      return (
                        <button
                          type="button"
                          key={roleKey}
                          onClick={() => setSelectedRole(roleKey)}
                          className={`p-2 text-left rounded-lg border transition ${
                            isSelected
                              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          <div className="text-xs font-bold">{item.accountLabel}</div>
                          <div className={`text-[10px] ${isSelected ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'}`}>
                            {item.dashboardTitle} only
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required={!pendingGoogleUser}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Juanito Vargas"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  {selectedRole === 'resident' ? (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Residential Purok
                      </label>
                      <select
                        value={purok}
                        onChange={(e) => setPurok(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="Purok 1">Purok 1</option>
                        <option value="Purok 2">Purok 2</option>
                        <option value="Purok 3">Purok 3</option>
                        <option value="Purok 4">Purok 4</option>
                        <option value="Purok 5">Purok 5</option>
                        <option value="Purok 6">Purok 6 (River)</option>
                        <option value="Purok 7">Purok 7 (River)</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Assigned Post
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={ROLE_CLASSIFICATIONS[selectedRole].defaultProfile.purok || 'Barangay Hall'}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-600 dark:text-slate-400"
                      />
                    </div>
                  )}
                </div>

                {!pendingGoogleUser && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs uppercase tracking-wider shadow transition disabled:opacity-60"
                >
                  {loading
                    ? 'Creating Account...'
                    : pendingGoogleUser
                    ? `Complete Sign Up (${ROLE_CLASSIFICATIONS[selectedRole].accountLabel})`
                    : `Sign Up as ${ROLE_CLASSIFICATIONS[selectedRole].accountLabel}`}
                </button>
              </form>

              {!pendingGoogleUser && (
                <>
                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                    <span className="mx-3 text-[11px] uppercase text-slate-400 font-semibold">or</span>
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleContinueWithGoogle}
                    className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 py-2.5 px-4 text-xs font-semibold text-slate-800 dark:text-white shadow-sm transition disabled:opacity-60"
                  >
                    {googleButtonIcon}
                    Continue with Google
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

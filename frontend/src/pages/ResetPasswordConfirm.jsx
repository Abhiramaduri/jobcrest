import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Lock, ShieldAlert } from 'lucide-react';
import authApi from '../api/authApi';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import toast from 'react-hot-toast';

export const ResetPasswordConfirm = () => {
  const [searchParams] = useSearchParams();
  const routeParams = useParams();

  const uid = searchParams.get('uid') || routeParams.uid || '';
  const token = searchParams.get('token') || routeParams.token || '';

  const [isValidating, setIsValidating] = useState(true);
  const [isTokenValid, setIsTokenValid] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm();

  const newPasswordVal = watch('new_password');

  useEffect(() => {
    const verifyLink = async () => {
      if (!uid || !token) {
        setIsTokenValid(false);
        setErrorMessage('This password reset link is incomplete or invalid.');
        setIsValidating(false);
        return;
      }

      setIsValidating(true);
      try {
        await authApi.validatePasswordResetToken({ uid, token });
        setIsTokenValid(true);
        setErrorMessage('');
      } catch (err) {
        setIsTokenValid(false);
        setErrorMessage(
          err?.response?.data?.detail || 'This password reset link has expired or is invalid.'
        );
      } finally {
        setIsValidating(false);
      }
    };

    verifyLink();
  }, [uid, token]);

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await authApi.passwordResetConfirm({
        uid,
        token,
        new_password: data.new_password,
        confirm_password: data.confirm_password,
      });
      setIsDone(true);
      toast.success('Password reset successfully!');
    } catch (err) {
      const msg =
        err?.response?.data?.detail || 'Unable to reset password. Please request a new link.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isValidating) {
    return (
      <div className="bg-white rounded-3xl border border-sand-border p-6 sm:p-10 shadow-wine-md space-y-5">
        <div className="h-7 w-48 mx-auto rounded-lg bg-sand-canvas skeleton" />
        <div className="h-4 w-64 mx-auto rounded-lg bg-sand-canvas skeleton" />
        <div className="h-12 w-full rounded-xl bg-sand-canvas skeleton" />
        <div className="h-12 w-full rounded-xl bg-sand-canvas skeleton" />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-sand-border p-6 sm:p-10 shadow-wine-md space-y-6">
      <div className="text-center space-y-1.5">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-wine-deep">
          {isDone
            ? 'Password Reset!'
            : isTokenValid
            ? 'Choose New Password'
            : 'Invalid Reset Link'}
        </h2>
        <p className="text-xs sm:text-sm text-ink-muted">
          {isDone
            ? 'Your password has been updated successfully'
            : isTokenValid
            ? 'Set a strong new password for your JobCrest account'
            : 'We could not verify your password reset request'}
        </p>
      </div>

      {isDone ? (
        <div className="p-6 bg-sand-canvas/50 border border-sand-border rounded-2xl text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-wine-tint text-wine-deep flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            Your password has been updated. You can now sign in with your new credentials.
          </p>
          <Link to="/login" className="block">
            <Button variant="primary" size="sm" className="w-full">
              Sign In Now
            </Button>
          </Link>
        </div>
      ) : !isTokenValid ? (
        <div className="p-6 bg-rose-50/70 border border-rose-200 rounded-2xl text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <p className="text-xs text-rose-900 leading-relaxed">{errorMessage}</p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <Link to="/forgot-password">
              <Button variant="primary" size="sm">
                Request New Reset Link
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" size="sm">
                Back to Sign In
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <Input
            label="New Password"
            type="password"
            placeholder="••••••••••••"
            icon={Lock}
            {...register('new_password', {
              required: 'New password is required',
              minLength: { value: 8, message: 'Minimum 8 characters' },
            })}
            error={errors.new_password?.message}
          />
          <Input
            label="Confirm New Password"
            type="password"
            placeholder="••••••••••••"
            icon={Lock}
            {...register('confirm_password', {
              required: 'Please confirm your password',
              validate: (val) => val === newPasswordVal || 'Passwords do not match',
            })}
            error={errors.confirm_password?.message}
          />
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            className="w-full"
          >
            Update Password
          </Button>
          <div className="pt-1 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-wine-deep"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};

export default ResetPasswordConfirm;

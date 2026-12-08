import React, { useState, useEffect, useRef } from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogContent,
    Divider,
    Link,
    Stack,
    TextField,
    Typography,
    InputAdornment,
    CircularProgress,
    useMediaQuery,
    alpha,
    Alert,
    IconButton,
} from '@mui/material';
import { useTheme } from '@mui/material';
import IconifyIcon from '../../../components/base/iconifyIcon';
import { useAuth } from '../../../context/index'; // ← match your path

interface PasswordResetModalProps {
    open: boolean;
    onClose: () => void;
    appName?: string;
}

type ResetStep = 'email' | 'otp' | 'password' | 'success';

const OTP_LENGTH = 6;
const OTP_PURPOSE_PASSWORD_RESET = 1;

const PasswordResetModal: React.FC<PasswordResetModalProps> = ({
    open,
    onClose,
    appName = 'SchoolPilot',
}) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const { authClient } = useAuth();

    const [currentStep, setCurrentStep] = useState<ResetStep>('email');
    const [email, setEmail] = useState<string>('');
    const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
    const [newPassword, setNewPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');
    const [timer, setTimer] = useState<number>(60);
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

    const resetTokenRef = useRef<string | null>(null);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    /* ── countdown ── */
    useEffect(() => {
        if (timer <= 0 || currentStep !== 'otp') return;
        const id = setInterval(() => setTimer((p) => p - 1), 1000);
        return () => clearInterval(id);
    }, [timer, currentStep]);

    /* ── autofocus first OTP box ── */
    useEffect(() => {
        if (currentStep === 'otp' && inputRefs.current[0]) {
            setTimeout(() => inputRefs.current[0]?.focus(), 100);
        }
    }, [currentStep]);

    /* ── reset when modal closes ── */
    useEffect(() => {
        if (!open) resetState();
    }, [open]);

    const resetState = () => {
        setCurrentStep('email');
        setEmail('');
        setOtp(Array(OTP_LENGTH).fill(''));
        setNewPassword('');
        setConfirmPassword('');
        setError('');
        setTimer(60);
        setLoading(false);
        setShowPassword(false);
        setShowConfirmPassword(false);
        resetTokenRef.current = null;
    };

    const validateEmail = (value: string) =>
        /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/.test(value);

    const validatePassword = (value: string): string | null => {
        if (value.length < 8) return 'Password must be at least 8 characters';
        if (!/[A-Z]/.test(value)) return 'Password must contain at least one uppercase letter';
        if (!/[a-z]/.test(value)) return 'Password must contain at least one lowercase letter';
        if (!/[0-9]/.test(value)) return 'Password must contain at least one number';
        return null;
    };

    /* ═════════ Step 1: send OTP ═════════ */
    const handleEmailSubmit = async () => {
        if (!email) return setError('Email is required');
        if (!validateEmail(email)) return setError('Please enter a valid email address');

        setLoading(true);
        setError('');

        try {
            await authClient.sendOtp(email, OTP_PURPOSE_PASSWORD_RESET);
            setCurrentStep('otp');
            setTimer(60);
        } catch (err: any) {
            setError(err?.message || 'Failed to send OTP. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    /* ═════════ Step 2: OTP inputs ═════════ */
    const handleOtpChange = (index: number, value: string) => {
        const digit = value.replace(/\D/g, '').slice(0, 1);
        const next = [...otp];
        next[index] = digit;
        setOtp(next);
        if (digit && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    };

    const handleOtpKeyDown = (
        index: number,
        e: React.KeyboardEvent<HTMLInputElement>
    ) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pasted = e.clipboardData
            .getData('text/plain')
            .replace(/\D/g, '')
            .slice(0, OTP_LENGTH);
        const next = [...otp];
        for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
        setOtp(next);
        const nextEmpty = next.findIndex((d) => d === '');
        inputRefs.current[nextEmpty !== -1 ? nextEmpty : OTP_LENGTH - 1]?.focus();
    };

    const handleOtpVerify = async () => {
        const otpString = otp.join('');
        if (otpString.length !== OTP_LENGTH) {
            return setError(`Please enter all ${OTP_LENGTH} digits`);
        }

        setLoading(true);
        setError('');

        try {
            const result = await authClient.verifyOtp(
                email,
                otpString,
                OTP_PURPOSE_PASSWORD_RESET
            );
            resetTokenRef.current = result.resetToken ?? null;
            if (!resetTokenRef.current) {
                throw new Error('Verification succeeded but no reset token was returned.');
            }
            setCurrentStep('password');
        } catch (err: any) {
            setError(err?.message || 'Invalid or expired code. Please try again.');
            setOtp(Array(OTP_LENGTH).fill(''));
            inputRefs.current[0]?.focus();
        } finally {
            setLoading(false);
        }
    };

    /* ═════════ Resend ═════════ */
    const handleResendOtp = async () => {
        if (timer > 0) return;
        setLoading(true);
        setError('');

        try {
            await authClient.sendOtp(email, OTP_PURPOSE_PASSWORD_RESET);
            setTimer(60);
            setOtp(Array(OTP_LENGTH).fill(''));
            inputRefs.current[0]?.focus();
        } catch (err: any) {
            setError(err?.message || 'Failed to resend OTP. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    /* ═════════ Step 3: change password ═════════ */
    const handlePasswordSubmit = async () => {
        const passwordError = validatePassword(newPassword);
        if (passwordError) return setError(passwordError);
        if (newPassword !== confirmPassword) return setError('Passwords do not match');

        const token = resetTokenRef.current;
        if (!token) {
            setError('Your verification expired. Please request a new code.');
            setCurrentStep('email');
            setOtp(Array(OTP_LENGTH).fill(''));
            setNewPassword('');
            setConfirmPassword('');
            return;
        }

        setLoading(true);
        setError('');

        try {
            await authClient.changePasswordWithToken(email, newPassword, token);
            resetTokenRef.current = null;
            setCurrentStep('success');
        } catch (err: any) {
            setError(err?.message || 'Failed to reset password. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        resetState();
        onClose();
    };

    /* ───────────────────── Renderers ───────────────────── */

    const renderEmailStep = () => (
        <>
            <Box sx={{ textAlign: 'center', mb: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '1.1rem', sm: '1.25rem' }, mb: 1 }}>
                    Request Password Reset
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                    Enter your email address and we'll send you a {OTP_LENGTH}-digit OTP to reset your password.
                </Typography>
            </Box>

            <Stack spacing={3}>
                <TextField
                    label="Email Address"
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(''); }}
                    error={!!error}
                    helperText={error}
                    fullWidth
                    placeholder="teacher@school.com"
                    disabled={loading}
                    size="medium"
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <IconifyIcon
                                    icon="mdi:email-outline"
                                    color={error ? theme.palette.error.main : theme.palette.text.secondary}
                                    width={20}
                                />
                            </InputAdornment>
                        ),
                    }}
                    sx={{
                        '& .MuiOutlinedInput-root': {
                            borderRadius: '12px',
                            bgcolor: alpha(theme.palette.background.default, 0.6),
                            '&:hover': { bgcolor: alpha(theme.palette.background.default, 0.8) },
                            '&.Mui-focused': {
                                bgcolor: alpha(theme.palette.background.default, 0.9),
                                boxShadow: `0 4px 12px ${alpha(theme.palette.background.default, 0.15)}`,
                            },
                        },
                    }}
                />

                <Stack direction="row" spacing={2} justifyContent="flex-end">
                    <Button
                        onClick={handleClose}
                        variant="outlined"
                        disabled={loading}
                        sx={{
                            borderRadius: '10px', textTransform: 'none', fontWeight: 600, px: 3,
                            transition: 'all 0.2s ease', '&:hover': { transform: 'translateY(-1px)' },
                        }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleEmailSubmit}
                        variant="contained"
                        disabled={loading || !email}
                        sx={{
                            borderRadius: '10px', textTransform: 'none', fontWeight: 600, px: 4,
                            background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                            '&:hover': {
                                background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.secondary.dark} 100%)`,
                                transform: 'translateY(-1px)',
                                boxShadow: `0 4px 16px ${alpha(theme.palette.primary.main, 0.4)}`,
                            },
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {loading ? <CircularProgress size={22} sx={{ color: theme.palette.common.white }} /> : 'Send OTP'}
                    </Button>
                </Stack>
            </Stack>
        </>
    );

    const renderOtpStep = () => (
        <>
            <Box sx={{ textAlign: 'center', mb: 3 }}>
                <Box sx={{
                    width: 56, height: 56, borderRadius: '50%',
                    bgcolor: alpha(theme.palette.primary.main, 0.1),
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    mx: 'auto', mb: 2,
                }}>
                    <IconifyIcon icon="mdi:shield-check-outline" width={28} color={theme.palette.primary.main} />
                </Box>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '1rem', sm: '1.1rem' }, mb: 1 }}>
                    Verify Your Identity
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                    We've sent a {OTP_LENGTH}-digit OTP to <strong>{email}</strong>
                </Typography>
            </Box>

            <Stack spacing={3}>
                <Box sx={{ display: 'flex', justifyContent: 'center', gap: { xs: 1, sm: 2 } }}>
                    {otp.map((digit, index) => (
                        <TextField
                            key={index}
                            inputRef={(el) => (inputRefs.current[index] = el)}
                            type="text"
                            value={digit}
                            onChange={(e) => handleOtpChange(index, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(index, e)}
                            onPaste={index === 0 ? handleOtpPaste : undefined}
                            disabled={loading}
                            inputProps={{ maxLength: 1, inputMode: 'numeric', pattern: '[0-9]*' }}
                            sx={{
                                width: { xs: '40px', sm: '48px' },
                                '& .MuiOutlinedInput-root': {
                                    height: { xs: '48px', sm: '56px' },
                                    borderRadius: '12px',
                                    '& fieldset': { borderColor: alpha(theme.palette.divider, 0.2), borderWidth: '2px' },
                                    '&:hover fieldset': { borderColor: alpha(theme.palette.primary.main, 0.5) },
                                    '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main, borderWidth: '2px' },
                                    '& input': {
                                        textAlign: 'center', padding: 0,
                                        fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600,
                                    },
                                },
                            }}
                        />
                    ))}
                </Box>

                {error && (
                    <Alert severity="error" sx={{ borderRadius: '10px' }} onClose={() => setError('')}>
                        {error}
                    </Alert>
                )}

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                        <IconifyIcon icon="mdi:clock-outline" width={16} style={{ marginRight: 4 }} />
                        {timer > 0 ? `Resend in ${timer}s` : (
                            <Link
                                component="button"
                                onClick={handleResendOtp}
                                disabled={loading}
                                sx={{
                                    color: theme.palette.primary.main, fontWeight: 500, cursor: 'pointer',
                                    '&:hover': { color: theme.palette.primary.dark },
                                    '&:disabled': { color: theme.palette.text.disabled, cursor: 'not-allowed' },
                                }}
                            >
                                Didn't receive OTP? Click here
                            </Link>
                        )}
                    </Typography>

                    <Button
                        onClick={handleOtpVerify}
                        variant="contained"
                        disabled={loading || otp.some((d) => d === '')}
                        sx={{
                            borderRadius: '10px', textTransform: 'none', fontWeight: 600, px: 4,
                            background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                            '&:hover': {
                                background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.secondary.dark} 100%)`,
                                transform: 'translateY(-1px)',
                            },
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {loading ? <CircularProgress size={22} sx={{ color: theme.palette.common.white }} /> : 'Verify OTP'}
                    </Button>
                </Box>

                <Button
                    onClick={handleClose}
                    variant="outlined"
                    fullWidth
                    disabled={loading}
                    sx={{
                        borderRadius: '10px', textTransform: 'none', fontWeight: 600,
                        transition: 'all 0.2s ease', '&:hover': { transform: 'translateY(-1px)' },
                    }}
                >
                    Cancel
                </Button>
            </Stack>
        </>
    );

    const renderPasswordStep = () => (
        <>
            <Box sx={{ textAlign: 'center', mb: 3 }}>
                <Box sx={{
                    width: 56, height: 56, borderRadius: '50%',
                    bgcolor: alpha(theme.palette.success.main, 0.1),
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    mx: 'auto', mb: 2,
                }}>
                    <IconifyIcon icon="mdi:check-circle-outline" width={28} color={theme.palette.success.main} />
                </Box>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '1rem', sm: '1.1rem' }, mb: 1 }}>
                    Create New Password
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                    Create a strong password for your account
                </Typography>
            </Box>

            <Stack spacing={3}>
                <TextField
                    label="New Password"
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
                    error={!!error && !error.includes('match')}
                    helperText={
                        error && !error.includes('match')
                            ? error
                            : 'Must be at least 8 characters with uppercase, lowercase, and number'
                    }
                    fullWidth
                    placeholder="Enter new password"
                    disabled={loading}
                    size="medium"
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <IconifyIcon
                                    icon="mdi:lock-outline"
                                    color={error ? theme.palette.error.main : theme.palette.text.secondary}
                                    width={20}
                                />
                            </InputAdornment>
                        ),
                        endAdornment: (
                            <InputAdornment position="end">
                                <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" disabled={loading}>
                                    <IconifyIcon
                                        icon={showPassword ? 'mdi:eye-off-outline' : 'mdi:eye-outline'}
                                        width={20}
                                    />
                                </IconButton>
                            </InputAdornment>
                        ),
                    }}
                    sx={{
                        '& .MuiOutlinedInput-root': {
                            borderRadius: '12px',
                            bgcolor: alpha(theme.palette.background.paper, 0.6),
                            '&:hover': { bgcolor: alpha(theme.palette.background.paper, 0.8) },
                            '&.Mui-focused': {
                                bgcolor: alpha(theme.palette.background.paper, 0.9),
                                boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, 0.15)}`,
                            },
                        },
                    }}
                />

                <TextField
                    label="Confirm Password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                    error={!!error && error.includes('match')}
                    helperText={error && error.includes('match') ? error : ''}
                    fullWidth
                    placeholder="Confirm new password"
                    disabled={loading}
                    size="medium"
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <IconifyIcon
                                    icon="mdi:lock-check-outline"
                                    color={error && error.includes('match') ? theme.palette.error.main : theme.palette.text.secondary}
                                    width={20}
                                />
                            </InputAdornment>
                        ),
                        endAdornment: (
                            <InputAdornment position="end">
                                <IconButton onClick={() => setShowConfirmPassword(!showConfirmPassword)} edge="end" disabled={loading}>
                                    <IconifyIcon
                                        icon={showConfirmPassword ? 'mdi:eye-off-outline' : 'mdi:eye-outline'}
                                        width={20}
                                    />
                                </IconButton>
                            </InputAdornment>
                        ),
                    }}
                    sx={{
                        '& .MuiOutlinedInput-root': {
                            borderRadius: '12px',
                            bgcolor: alpha(theme.palette.background.paper, 0.6),
                            '&:hover': { bgcolor: alpha(theme.palette.background.paper, 0.8) },
                            '&.Mui-focused': {
                                bgcolor: alpha(theme.palette.background.paper, 0.9),
                                boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, 0.15)}`,
                            },
                        },
                    }}
                />

                {error && error.includes('match') && (
                    <Alert severity="error" sx={{ borderRadius: '10px' }} onClose={() => setError('')}>
                        {error}
                    </Alert>
                )}

                <Stack direction="row" spacing={2}>
                    <Button
                        onClick={handleClose}
                        variant="outlined"
                        fullWidth
                        disabled={loading}
                        sx={{
                            borderRadius: '10px', textTransform: 'none', fontWeight: 600,
                            transition: 'all 0.2s ease', '&:hover': { transform: 'translateY(-1px)' },
                        }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handlePasswordSubmit}
                        variant="contained"
                        fullWidth
                        disabled={loading || !newPassword || !confirmPassword || newPassword !== confirmPassword}
                        sx={{
                            borderRadius: '10px', textTransform: 'none', fontWeight: 600,
                            background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                            '&:hover': {
                                background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.secondary.dark} 100%)`,
                                transform: 'translateY(-1px)',
                            },
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {loading ? <CircularProgress size={22} sx={{ color: theme.palette.common.white }} /> : 'Reset Password'}
                    </Button>
                </Stack>
            </Stack>
        </>
    );

    const renderSuccessStep = () => (
        <Box sx={{ textAlign: 'center', py: 2 }}>
            <Box sx={{
                width: 72, height: 72, borderRadius: '50%',
                bgcolor: alpha(theme.palette.success.main, 0.12),
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                mx: 'auto', mb: 2,
            }}>
                <IconifyIcon icon="mdi:check-circle-outline" width={40} color={theme.palette.success.main} />
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '1.1rem', sm: '1.2rem' }, mb: 1.5 }}>
                Password Reset Successful!
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.85rem', sm: '0.9rem' }, mb: 3, lineHeight: 1.6 }}>
                Your password has been reset successfully.
                <br />
                You can now login with your new password.
            </Typography>
            <Button
                onClick={handleClose}
                variant="contained"
                fullWidth
                sx={{
                    borderRadius: '10px', textTransform: 'none', fontWeight: 600, py: 1.2,
                    background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                    '&:hover': {
                        background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.secondary.dark} 100%)`,
                        transform: 'translateY(-1px)',
                    },
                    transition: 'all 0.2s ease',
                }}
            >
                Return to Login
            </Button>
        </Box>
    );

    return (
        <Dialog
            open={open}
            onClose={(event, reason) => {
                if (reason === 'backdropClick' && currentStep !== 'success') return;
                handleClose();
            }}
            maxWidth="sm"
            fullWidth
            fullScreen={isMobile}
            PaperProps={{
                sx: {
                    borderRadius: { xs: 0, sm: 4 },
                    bgcolor: alpha(theme.palette.background.default, 0.95),
                    backdropFilter: 'blur(20px)',
                    border: `1px solid ${alpha(theme.palette.common.white, 0.12)}`,
                    maxWidth: '480px',
                    width: '100%',
                    m: { xs: 0, sm: 2 },
                    position: 'relative',
                    overflow: 'hidden',
                },
            }}
        >
            <Box sx={{
                position: 'absolute', top: -100, right: -100, width: 200, height: 200, borderRadius: '50%',
                background: `radial-gradient(circle, ${alpha(theme.palette.primary.light, 0.15)} 0%, transparent 70%)`,
                zIndex: 0,
            }} />
            <Box sx={{
                position: 'absolute', bottom: -80, left: -80, width: 180, height: 180, borderRadius: '50%',
                background: `radial-gradient(circle, ${alpha(theme.palette.secondary.light, 0.12)} 0%, transparent 70%)`,
                zIndex: 0,
            }} />

            <DialogContent sx={{ position: 'relative', zIndex: 1, p: { xs: 3, sm: 4 } }}>
                <Box sx={{ mb: 3, textAlign: 'center' }}>
                    <Typography
                        variant="h5"
                        sx={{
                            fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.5rem' },
                            background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                            backgroundClip: 'text', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                        }}
                    >
                        {appName}
                    </Typography>
                    <Divider sx={{ mt: 2, mb: 3 }} />
                </Box>

                {currentStep === 'email' && renderEmailStep()}
                {currentStep === 'otp' && renderOtpStep()}
                {currentStep === 'password' && renderPasswordStep()}
                {currentStep === 'success' && renderSuccessStep()}
            </DialogContent>
        </Dialog>
    );
};

export default PasswordResetModal;
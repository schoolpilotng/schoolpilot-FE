import React, { useState } from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogContent,
    Divider,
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
import { useAuth } from '../../../context';

interface ForcePasswordChangeModalProps {
    open: boolean;
    onSuccess: () => void;
}

const validatePassword = (value: string): string | null => {
    if (value.length < 8) return 'Password must be at least 8 characters';
    if (!/[A-Z]/.test(value)) return 'Password must contain at least one uppercase letter';
    if (!/[a-z]/.test(value)) return 'Password must contain at least one lowercase letter';
    if (!/[0-9]/.test(value)) return 'Password must contain at least one number';
    return null;
};

const ForcePasswordChangeModal: React.FC<ForcePasswordChangeModalProps> = ({
    open,
    onSuccess,
}) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const { authClient, login, userEmail, setMustChangePassword } = useAuth();

    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async () => {
        setError('');

        const pwError = validatePassword(newPassword);
        if (pwError) return setError(pwError);
        if (newPassword !== confirmPassword) return setError('Passwords do not match.');

        setLoading(true);

        try {
            // 1. Change password. The JWT proves the user is authenticated
            //    (and carries must_change_password=true, which is what the
            //    backend uses to authorise this path).
            await authClient.changePassword(newPassword);

            // 2. Re-login with the new password to receive a fresh token
            //    WITHOUT the must_change_password claim.
            const loginResult = await login(userEmail || '', newPassword);
            if (loginResult?.success === false) {
                throw new Error(
                    loginResult?.message ||
                    'Password was changed, but we could not refresh your session. Please log in again.'
                );
            }

            // 3. Clear the local flag so the UI stops blocking.
            setMustChangePassword(false);
            onSuccess();
        } catch (err: any) {
            setError(err?.message || 'Failed to update your password. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog
            open={open}
            maxWidth="sm"
            fullWidth
            fullScreen={isMobile}
            disableEscapeKeyDown
            onClose={(_, reason) => {
                if (reason === 'backdropClick' || reason === 'escapeKeyDown') return;
            }}
            PaperProps={{
                sx: {
                    borderRadius: { xs: 0, sm: 4 },
                    bgcolor: alpha(theme.palette.background.default, 0.97),
                    backdropFilter: 'blur(20px)',
                    border: `1px solid ${alpha(theme.palette.common.white, 0.12)}`,
                    maxWidth: '480px',
                    width: '100%',
                    m: { xs: 0, sm: 2 },
                },
            }}
        >
            <DialogContent sx={{ p: { xs: 3, sm: 4 } }}>
                <Box sx={{ textAlign: 'center', mb: 3 }}>
                    <Box
                        sx={{
                            width: 64,
                            height: 64,
                            borderRadius: '50%',
                            bgcolor: alpha(theme.palette.warning.main, 0.12),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            mx: 'auto',
                            mb: 2,
                        }}
                    >
                        <IconifyIcon
                            icon="mdi:shield-alert-outline"
                            width={32}
                            color={theme.palette.warning.main}
                        />
                    </Box>
                    <Typography
                        variant="h6"
                        sx={{ fontWeight: 700, fontSize: { xs: '1.1rem', sm: '1.25rem' }, mb: 1 }}
                    >
                        Set a new password
                    </Typography>
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ fontSize: { xs: '0.8rem', sm: '0.875rem' }, lineHeight: 1.6 }}
                    >
                        You're logged in with a temporary password from your school admin.
                        For the security of your account and your students' data, please
                        set a new password before continuing.
                    </Typography>
                </Box>

                <Divider sx={{ mb: 3 }} />

                <Stack spacing={2.5}>
                    <TextField
                        label="New password"
                        type={showNew ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => {
                            setNewPassword(e.target.value);
                            setError('');
                        }}
                        fullWidth
                        autoFocus
                        disabled={loading}
                        helperText="At least 8 characters, with uppercase, lowercase, and a number"
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <IconifyIcon icon="mdi:lock-plus-outline" width={20} />
                                </InputAdornment>
                            ),
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        onClick={() => setShowNew(!showNew)}
                                        edge="end"
                                        disabled={loading}
                                    >
                                        <IconifyIcon
                                            icon={showNew ? 'mdi:eye-off-outline' : 'mdi:eye-outline'}
                                            width={20}
                                        />
                                    </IconButton>
                                </InputAdornment>
                            ),
                        }}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: '12px' } }}
                    />

                    <TextField
                        label="Confirm new password"
                        type={showConfirm ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            setError('');
                        }}
                        fullWidth
                        disabled={loading}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <IconifyIcon icon="mdi:lock-check-outline" width={20} />
                                </InputAdornment>
                            ),
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        onClick={() => setShowConfirm(!showConfirm)}
                                        edge="end"
                                        disabled={loading}
                                    >
                                        <IconifyIcon
                                            icon={showConfirm ? 'mdi:eye-off-outline' : 'mdi:eye-outline'}
                                            width={20}
                                        />
                                    </IconButton>
                                </InputAdornment>
                            ),
                        }}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: '12px' } }}
                    />

                    {error && (
                        <Alert severity="error" sx={{ borderRadius: '10px' }} onClose={() => setError('')}>
                            {error}
                        </Alert>
                    )}

                    <Button
                        variant="contained"
                        onClick={handleSubmit}
                        disabled={
                            loading ||
                            !newPassword ||
                            !confirmPassword ||
                            newPassword !== confirmPassword
                        }
                        fullWidth
                        sx={{
                            py: 1.4,
                            borderRadius: '12px',
                            fontWeight: 700,
                            textTransform: 'none',
                            background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                            '&:hover': {
                                background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.secondary.dark} 100%)`,
                                transform: 'translateY(-1px)',
                            },
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {loading ? (
                            <CircularProgress size={22} sx={{ color: theme.palette.common.white }} />
                        ) : (
                            'Set password and continue'
                        )}
                    </Button>

                    <Typography
                        variant="caption"
                        color="text.disabled"
                        textAlign="center"
                        sx={{ fontSize: '0.7rem' }}
                    >
                        You won't be able to continue until this step is complete.
                    </Typography>
                </Stack>
            </DialogContent>
        </Dialog>
    );
};

export default ForcePasswordChangeModal;